-- Reward Mate Full Affiliate Network Migration
-- Adds real tracking/postback keys, coupon codes, traffic sources, payout requests,
-- atomic financial triggers/RPCs, covering indexes, and hardened RLS policies.

-- ============================================================
-- 1. PRIVATE SECURITY SCHEMA & ADMIN HELPER
-- ============================================================
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND user_type = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated, service_role;

-- ============================================================
-- 2. ENHANCE EXISTING TABLES
-- ============================================================

-- Campaigns enhancements
ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS cookie_window_days INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS allow_deeplinks BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT false;

-- Clicks enhancements (SubID, deep link destination, device, country, cookie)
ALTER TABLE public.clicks
  ADD COLUMN IF NOT EXISTS sub_id TEXT,
  ADD COLUMN IF NOT EXISTS sub_id_2 TEXT,
  ADD COLUMN IF NOT EXISTS destination_url TEXT,
  ADD COLUMN IF NOT EXISTS country TEXT,
  ADD COLUMN IF NOT EXISTS device_type TEXT,
  ADD COLUMN IF NOT EXISTS cookie_id TEXT;

-- Conversions enhancements (support 'voided', coupon attribution, metadata, timestamps)
ALTER TABLE public.conversions
  ADD COLUMN IF NOT EXISTS sub_id TEXT,
  ADD COLUMN IF NOT EXISTS coupon_code TEXT,
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'AUD',
  ADD COLUMN IF NOT EXISTS attribution_method TEXT NOT NULL DEFAULT 'click',
  ADD COLUMN IF NOT EXISTS ip_address TEXT,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS voided_at TIMESTAMPTZ;

ALTER TABLE public.conversions DROP CONSTRAINT IF EXISTS conversions_status_check;
ALTER TABLE public.conversions
  ADD CONSTRAINT conversions_status_check
  CHECK (status IN ('pending', 'approved', 'rejected', 'voided'));

ALTER TABLE public.conversions DROP CONSTRAINT IF EXISTS conversions_attribution_method_check;
ALTER TABLE public.conversions
  ADD CONSTRAINT conversions_attribution_method_check
  CHECK (attribution_method IN ('click', 'coupon', 'manual', 'pixel'));

-- Idempotent deduplication for merchant order IDs per campaign
CREATE UNIQUE INDEX IF NOT EXISTS idx_conversions_campaign_tx_unique
  ON public.conversions (campaign_id, transaction_id)
  WHERE transaction_id IS NOT NULL AND transaction_id <> '';

-- Program applications: allow 'suspended' status
ALTER TABLE public.program_applications DROP CONSTRAINT IF EXISTS program_applications_status_check;
ALTER TABLE public.program_applications
  ADD CONSTRAINT program_applications_status_check
  CHECK (status IN ('pending', 'approved', 'rejected', 'suspended'));

-- ============================================================
-- 3. NEW AFFILIATE NETWORK TABLES
-- ============================================================

-- 3a. Traffic Sources (replaces localStorage-only publisher sources)
CREATE TABLE IF NOT EXISTS public.traffic_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  publisher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'Website',
  is_default BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.traffic_sources ENABLE ROW LEVEL SECURITY;

-- 3b. Advertiser Tracking Keys (S2S postback secrets & cookie window)
CREATE TABLE IF NOT EXISTS public.advertiser_tracking_keys (
  advertiser_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  postback_secret TEXT NOT NULL UNIQUE DEFAULT ('rm_live_' || replace(gen_random_uuid()::text, '-', '')),
  webhook_url TEXT,
  cookie_window_days INTEGER NOT NULL DEFAULT 30 CHECK (cookie_window_days BETWEEN 1 AND 365),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.advertiser_tracking_keys ENABLE ROW LEVEL SECURITY;

-- Auto-provision tracking keys for existing advertisers
INSERT INTO public.advertiser_tracking_keys (advertiser_id)
SELECT id FROM public.profiles WHERE user_type = 'advertiser'
ON CONFLICT (advertiser_id) DO NOTHING;

-- 3c. Coupon / Promo Codes (Clickless attribution for influencers & deal sites)
CREATE TABLE IF NOT EXISTS public.coupon_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  advertiser_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  publisher_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  code TEXT NOT NULL UNIQUE,
  discount_description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'expired')),
  uses_count INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.coupon_codes ENABLE ROW LEVEL SECURITY;

-- 3d. Publisher Payout Requests Queue (Admin EFT/PayPal approval workflow)
CREATE TABLE IF NOT EXISTS public.payout_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  publisher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  payout_method TEXT NOT NULL CHECK (payout_method IN ('paypal', 'bank')),
  payout_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'paid', 'rejected')),
  payment_reference TEXT,
  admin_notes TEXT,
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  processed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.payout_requests ENABLE ROW LEVEL SECURITY;

-- Grants for exposed Data API tables (protected by RLS)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.traffic_sources TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.advertiser_tracking_keys TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coupon_codes TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.payout_requests TO authenticated;

-- ============================================================
-- 4. HARDENED TRIGGERS & ATOMIC FINANCIAL FUNCTIONS
-- ============================================================

-- 4a. Guard sensitive profile columns from non-admin self-escalation
CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Allow server/service_role/trigger context (auth.uid() is NULL) or verified admins
  IF (SELECT auth.uid()) IS NULL OR private.is_admin() THEN
    RETURN NEW;
  END IF;

  -- Prevent regular users from changing role, approval status, wallet balance, or fee rate
  NEW.user_type := OLD.user_type;
  NEW.approval_status := OLD.approval_status;
  NEW.wallet_balance := OLD.wallet_balance;
  NEW.commission_rate := OLD.commission_rate;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_profile_sensitive_fields() FROM PUBLIC;
DROP TRIGGER IF EXISTS trg_guard_profile_sensitive_fields ON public.profiles;
CREATE TRIGGER trg_guard_profile_sensitive_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_sensitive_fields();

-- 4b. Fix search_path & revoke public execute on auth triggers
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_role TEXT;
BEGIN
  v_role := COALESCE(NEW.raw_user_meta_data->>'user_type', 'publisher');
  IF v_role NOT IN ('advertiser', 'publisher') THEN
    v_role := 'publisher';
  END IF;

  INSERT INTO public.profiles (
    id, email, full_name, avatar_url, user_type, approval_status, wallet_balance,
    business_name, website, channels, traffic, onboarding_completed,
    contact_email, contact_phone, contact_role, business_address, abn
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', ''),
    v_role,
    'pending',
    0.00,
    COALESCE(NEW.raw_user_meta_data->>'business_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'website', ''),
    COALESCE(NEW.raw_user_meta_data->>'channels', ''),
    COALESCE(NEW.raw_user_meta_data->>'traffic', ''),
    COALESCE((NEW.raw_user_meta_data->>'onboarding_completed')::boolean, false),
    COALESCE(NEW.raw_user_meta_data->>'contact_email', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'contact_phone', ''),
    COALESCE(NEW.raw_user_meta_data->>'contact_role', ''),
    COALESCE(NEW.raw_user_meta_data->>'business_address', ''),
    COALESCE(NEW.raw_user_meta_data->>'abn', '')
  )
  ON CONFLICT (id) DO NOTHING;

  -- Provision tracking secret if advertiser
  IF v_role = 'advertiser' THEN
    INSERT INTO public.advertiser_tracking_keys (advertiser_id)
    VALUES (NEW.id)
    ON CONFLICT (advertiser_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.auto_confirm_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.email_confirmed_at := NOW();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.auto_confirm_new_user() FROM PUBLIC;

-- 4c. Atomic conversion approval + void reversal + wallet ledger logging
CREATE OR REPLACE FUNCTION public.handle_conversion_approval()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_advertiser_id UUID;
  v_campaign_name TEXT;
  v_rewardmate_fee NUMERIC(10,2);
  v_admin_id UUID;
  v_commission_rate NUMERIC(5,2);
BEGIN
  SELECT advertiser_id, name INTO v_advertiser_id, v_campaign_name
  FROM public.campaigns
  WHERE id = NEW.campaign_id;

  -- Transition -> APPROVED
  IF NEW.status = 'approved' AND (TG_OP = 'INSERT' OR OLD.status IS NULL OR OLD.status <> 'approved') THEN
    SELECT COALESCE(commission_rate, 1.50) INTO v_commission_rate
    FROM public.profiles
    WHERE id = v_advertiser_id;

    v_rewardmate_fee := ROUND(COALESCE(NEW.sale_amount, 0.00) * (COALESCE(v_commission_rate, 1.50) / 100.00), 2);
    NEW.rewardmate_fee := v_rewardmate_fee;
    NEW.approved_at := NOW();

    -- Credit publisher wallet
    UPDATE public.profiles
    SET wallet_balance = wallet_balance + NEW.payout
    WHERE id = NEW.publisher_id;

    INSERT INTO public.transactions (profile_id, type, amount, status, description)
    VALUES (
      NEW.publisher_id,
      'payout',
      NEW.payout,
      'completed',
      'Approved commission for ' || COALESCE(v_campaign_name, 'Campaign') || ' (Order: ' || COALESCE(NEW.transaction_id, NEW.id::text) || ')'
    );

    -- Debit advertiser wallet
    IF v_advertiser_id IS NOT NULL THEN
      UPDATE public.profiles
      SET wallet_balance = wallet_balance - (NEW.payout + v_rewardmate_fee)
      WHERE id = v_advertiser_id;

      INSERT INTO public.transactions (profile_id, type, amount, status, description)
      VALUES (
        v_advertiser_id,
        'spend',
        NEW.payout + v_rewardmate_fee,
        'completed',
        'Approved conversion payout + platform fee for ' || COALESCE(v_campaign_name, 'Campaign') || ' (Order: ' || COALESCE(NEW.transaction_id, NEW.id::text) || ')'
      );
    END IF;

    -- Credit admin fee
    SELECT id INTO v_admin_id FROM public.profiles WHERE user_type = 'admin' LIMIT 1;
    IF v_admin_id IS NOT NULL AND v_rewardmate_fee > 0 THEN
      UPDATE public.profiles
      SET wallet_balance = wallet_balance + v_rewardmate_fee
      WHERE id = v_admin_id;
    END IF;

    -- Increment campaign spend
    UPDATE public.campaigns
    SET spend = COALESCE(spend, 0.00) + NEW.payout
    WHERE id = NEW.campaign_id;
  END IF;

  -- Transition APPROVED -> VOIDED (Atomic reversal)
  IF TG_OP = 'UPDATE' AND OLD.status = 'approved' AND NEW.status = 'voided' THEN
    v_rewardmate_fee := COALESCE(OLD.rewardmate_fee, 0.00);
    NEW.voided_at := NOW();

    -- Reverse publisher credit
    UPDATE public.profiles
    SET wallet_balance = GREATEST(0, wallet_balance - OLD.payout)
    WHERE id = OLD.publisher_id;

    INSERT INTO public.transactions (profile_id, type, amount, status, description)
    VALUES (
      OLD.publisher_id,
      'spend',
      OLD.payout,
      'completed',
      'Voided commission reversal for ' || COALESCE(v_campaign_name, 'Campaign') || ' (Order: ' || COALESCE(OLD.transaction_id, OLD.id::text) || ')'
    );

    -- Refund advertiser
    IF v_advertiser_id IS NOT NULL THEN
      UPDATE public.profiles
      SET wallet_balance = wallet_balance + (OLD.payout + v_rewardmate_fee)
      WHERE id = v_advertiser_id;

      INSERT INTO public.transactions (profile_id, type, amount, status, description)
      VALUES (
        v_advertiser_id,
        'deposit',
        OLD.payout + v_rewardmate_fee,
        'completed',
        'Voided conversion refund for ' || COALESCE(v_campaign_name, 'Campaign') || ' (Order: ' || COALESCE(OLD.transaction_id, OLD.id::text) || ')'
      );
    END IF;

    -- Reverse admin fee
    SELECT id INTO v_admin_id FROM public.profiles WHERE user_type = 'admin' LIMIT 1;
    IF v_admin_id IS NOT NULL AND v_rewardmate_fee > 0 THEN
      UPDATE public.profiles
      SET wallet_balance = GREATEST(0, wallet_balance - v_rewardmate_fee)
      WHERE id = v_admin_id;
    END IF;

    -- Decrement campaign spend
    UPDATE public.campaigns
    SET spend = GREATEST(0, COALESCE(spend, 0.00) - OLD.payout)
    WHERE id = OLD.campaign_id;
  END IF;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.handle_conversion_approval() FROM PUBLIC;

-- 4d. Atomic RPC: Publisher requests a payout (deducts wallet & creates pending payout request)
CREATE OR REPLACE FUNCTION public.request_publisher_payout(p_amount NUMERIC)
RETURNS public.payout_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := (SELECT auth.uid());
  v_profile public.profiles%ROWTYPE;
  v_tx_id UUID;
  v_req public.payout_requests%ROWTYPE;
  v_details JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid FOR UPDATE;

  IF v_profile.id IS NULL THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  IF v_profile.user_type <> 'publisher' THEN
    RAISE EXCEPTION 'Only publishers can request payouts';
  END IF;

  IF v_profile.payout_method IS NULL THEN
    RAISE EXCEPTION 'Please configure a payout method in Account Settings first';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Invalid payout amount';
  END IF;

  IF p_amount < COALESCE(v_profile.payout_threshold, 50.00) THEN
    RAISE EXCEPTION 'Amount is below your minimum payout threshold of $% AUD', COALESCE(v_profile.payout_threshold, 50.00);
  END IF;

  IF v_profile.wallet_balance < p_amount THEN
    RAISE EXCEPTION 'Insufficient wallet balance ($% AUD available)', v_profile.wallet_balance;
  END IF;

  IF v_profile.payout_method = 'paypal' THEN
    v_details := jsonb_build_object('paypal_email', COALESCE(v_profile.paypal_email, ''));
  ELSE
    v_details := jsonb_build_object(
      'bank_name', COALESCE(v_profile.bank_name, ''),
      'bank_bsb', COALESCE(v_profile.bank_bsb, ''),
      'bank_account_number', COALESCE(v_profile.bank_account_number, ''),
      'bank_account_name', COALESCE(v_profile.bank_account_name, '')
    );
  END IF;

  -- Deduct balance atomically
  UPDATE public.profiles
  SET wallet_balance = wallet_balance - p_amount
  WHERE id = v_uid;

  -- Record pending withdrawal transaction
  INSERT INTO public.transactions (profile_id, type, amount, status, description)
  VALUES (
    v_uid,
    'withdrawal',
    p_amount,
    'pending',
    'Payout request via ' || UPPER(v_profile.payout_method)
  )
  RETURNING id INTO v_tx_id;

  -- Create payout request
  INSERT INTO public.payout_requests (
    publisher_id, amount, payout_method, payout_details, status, transaction_id
  )
  VALUES (
    v_uid, p_amount, v_profile.payout_method, v_details, 'pending', v_tx_id
  )
  RETURNING * INTO v_req;

  RETURN v_req;
END;
$$;

REVOKE ALL ON FUNCTION public.request_publisher_payout(NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_publisher_payout(NUMERIC) TO authenticated;

-- 4e. Atomic RPC: Admin processes a payout request (paid or rejected+refunded)
CREATE OR REPLACE FUNCTION public.process_payout_request(
  p_request_id UUID,
  p_action TEXT,
  p_reference TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.payout_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := (SELECT auth.uid());
  v_req public.payout_requests%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT private.is_admin() THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  IF p_action NOT IN ('paid', 'rejected', 'processing') THEN
    RAISE EXCEPTION 'Invalid payout action: %', p_action;
  END IF;

  SELECT * INTO v_req FROM public.payout_requests WHERE id = p_request_id FOR UPDATE;
  IF v_req.id IS NULL THEN
    RAISE EXCEPTION 'Payout request not found';
  END IF;

  IF v_req.status IN ('paid', 'rejected') THEN
    RAISE EXCEPTION 'Payout request has already been finalized (%)', v_req.status;
  END IF;

  UPDATE public.payout_requests
  SET status = p_action,
      payment_reference = COALESCE(p_reference, payment_reference),
      admin_notes = COALESCE(p_notes, admin_notes),
      processed_by = v_uid,
      processed_at = CASE WHEN p_action IN ('paid', 'rejected') THEN NOW() ELSE processed_at END
  WHERE id = p_request_id
  RETURNING * INTO v_req;

  IF p_action = 'paid' AND v_req.transaction_id IS NOT NULL THEN
    UPDATE public.transactions
    SET status = 'completed',
        description = description || CASE WHEN p_reference IS NOT NULL AND p_reference <> '' THEN ' (Ref: ' || p_reference || ')' ELSE '' END
    WHERE id = v_req.transaction_id;
  ELSIF p_action = 'rejected' THEN
    -- Refund publisher wallet atomically
    UPDATE public.profiles
    SET wallet_balance = wallet_balance + v_req.amount
    WHERE id = v_req.publisher_id;

    IF v_req.transaction_id IS NOT NULL THEN
      UPDATE public.transactions
      SET status = 'failed',
          description = description || ' — Rejected & Refunded'
      WHERE id = v_req.transaction_id;
    END IF;
  END IF;

  RETURN v_req;
END;
$$;

REVOKE ALL ON FUNCTION public.process_payout_request(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.process_payout_request(UUID, TEXT, TEXT, TEXT) TO authenticated;

-- 4f. RPC: Advertiser rotates their postback secret key
CREATE OR REPLACE FUNCTION public.rotate_advertiser_postback_secret()
RETURNS public.advertiser_tracking_keys
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := (SELECT auth.uid());
  v_key public.advertiser_tracking_keys%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  INSERT INTO public.advertiser_tracking_keys (advertiser_id, postback_secret, updated_at)
  VALUES (v_uid, 'rm_live_' || replace(gen_random_uuid()::text, '-', ''), NOW())
  ON CONFLICT (advertiser_id) DO UPDATE
    SET postback_secret = 'rm_live_' || replace(gen_random_uuid()::text, '-', ''),
        updated_at = NOW()
  RETURNING * INTO v_key;

  RETURN v_key;
END;
$$;

REVOKE ALL ON FUNCTION public.rotate_advertiser_postback_secret() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rotate_advertiser_postback_secret() TO authenticated;

-- ============================================================
-- 5. CLEAN, HARDENED, HIGH-PERFORMANCE RLS POLICIES
-- ============================================================

-- 5a. profiles
DROP POLICY IF EXISTS "Allow public read access to profiles" ON public.profiles;
DROP POLICY IF EXISTS "Allow users to update their own profiles or admin updates" ON public.profiles;

CREATE POLICY "profiles_select_all" ON public.profiles
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "profiles_update_owner_or_admin" ON public.profiles
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id OR private.is_admin())
  WITH CHECK ((SELECT auth.uid()) = id OR private.is_admin());

-- 5b. campaigns (split SELECT vs write to avoid multiple permissive policies)
DROP POLICY IF EXISTS "Allow public read access to campaigns" ON public.campaigns;
DROP POLICY IF EXISTS "Allow advertisers to manage their own campaigns" ON public.campaigns;

CREATE POLICY "campaigns_select_all" ON public.campaigns
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "campaigns_insert_owner_or_admin" ON public.campaigns
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = advertiser_id OR private.is_admin());

CREATE POLICY "campaigns_update_owner_or_admin" ON public.campaigns
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = advertiser_id OR private.is_admin())
  WITH CHECK ((SELECT auth.uid()) = advertiser_id OR private.is_admin());

CREATE POLICY "campaigns_delete_owner_or_admin" ON public.campaigns
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = advertiser_id OR private.is_admin());

-- 5c. affiliate_links
DROP POLICY IF EXISTS "Allow publishers to manage their own links" ON public.affiliate_links;

CREATE POLICY "affiliate_links_select_scoped" ON public.affiliate_links
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = publisher_id
    OR EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id AND c.advertiser_id = (SELECT auth.uid())
    )
    OR private.is_admin()
  );

CREATE POLICY "affiliate_links_insert_scoped" ON public.affiliate_links
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = publisher_id
    OR EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id AND c.advertiser_id = (SELECT auth.uid())
    )
    OR private.is_admin()
  );

CREATE POLICY "affiliate_links_delete_scoped" ON public.affiliate_links
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = publisher_id OR private.is_admin());

-- 5d. clicks (Publishers read own clicks, Advertisers read campaign clicks, Admins read all)
DROP POLICY IF EXISTS "Allow publishers to read their own clicks" ON public.clicks;

CREATE POLICY "clicks_select_scoped" ON public.clicks
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = publisher_id
    OR EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id AND c.advertiser_id = (SELECT auth.uid())
    )
    OR private.is_admin()
  );

-- 5e. conversions (Scoped SELECT + Advertiser/Admin UPDATE so approval & voiding actually works!)
DROP POLICY IF EXISTS "Allow publishers and advertisers to read related conversions" ON public.conversions;

CREATE POLICY "conversions_select_scoped" ON public.conversions
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = publisher_id
    OR EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id AND c.advertiser_id = (SELECT auth.uid())
    )
    OR private.is_admin()
  );

CREATE POLICY "conversions_update_advertiser_or_admin" ON public.conversions
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id AND c.advertiser_id = (SELECT auth.uid())
    )
    OR private.is_admin()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id AND c.advertiser_id = (SELECT auth.uid())
    )
    OR private.is_admin()
  );

CREATE POLICY "conversions_insert_advertiser_or_admin" ON public.conversions
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id AND c.advertiser_id = (SELECT auth.uid())
    )
    OR private.is_admin()
  );

-- 5f. transactions
DROP POLICY IF EXISTS "Allow users to read their own transactions" ON public.transactions;

CREATE POLICY "transactions_select_owner_or_admin" ON public.transactions
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = profile_id OR private.is_admin());

CREATE POLICY "transactions_insert_admin_only" ON public.transactions
  FOR INSERT TO authenticated
  WITH CHECK (private.is_admin());

-- 5g. messages
DROP POLICY IF EXISTS "Allow users to access their own messages" ON public.messages;
DROP POLICY IF EXISTS "Allow users to read their own messages" ON public.messages;
DROP POLICY IF EXISTS "Allow message inserts between valid roles" ON public.messages;

CREATE POLICY "messages_select_participants" ON public.messages
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid())::text = sender_id
    OR (SELECT auth.uid())::text = receiver_id
    OR private.is_admin()
  );

CREATE POLICY "messages_insert_valid_roles" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid())::text = sender_id
    AND (
      private.is_admin()
      OR EXISTS (
        SELECT 1
        FROM public.profiles s
        JOIN public.profiles r ON r.id::text = receiver_id
        WHERE s.id = (SELECT auth.uid())
          AND NOT (s.user_type = 'publisher' AND r.user_type = 'publisher')
          AND NOT (s.user_type = 'advertiser' AND r.user_type = 'advertiser')
      )
    )
  );

CREATE POLICY "messages_update_receiver" ON public.messages
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid())::text = receiver_id OR private.is_admin())
  WITH CHECK ((SELECT auth.uid())::text = receiver_id OR private.is_admin());

-- 5h. contact_inquiries (remove duplicate overlapping policies)
DROP POLICY IF EXISTS "Allow admins to manage contact inquiries" ON public.contact_inquiries;
DROP POLICY IF EXISTS "Allow admins to read inquiries" ON public.contact_inquiries;
DROP POLICY IF EXISTS "Allow admins to update inquiries" ON public.contact_inquiries;
DROP POLICY IF EXISTS "Allow public insert to contact inquiries" ON public.contact_inquiries;
DROP POLICY IF EXISTS "Allow public inserts" ON public.contact_inquiries;

CREATE POLICY "contact_inquiries_insert_public" ON public.contact_inquiries
  FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "contact_inquiries_select_admin" ON public.contact_inquiries
  FOR SELECT TO authenticated USING (private.is_admin());

CREATE POLICY "contact_inquiries_update_admin" ON public.contact_inquiries
  FOR UPDATE TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin());

CREATE POLICY "contact_inquiries_delete_admin" ON public.contact_inquiries
  FOR DELETE TO authenticated USING (private.is_admin());

-- 5i. program_applications
DROP POLICY IF EXISTS "Allow users to read related applications" ON public.program_applications;
DROP POLICY IF EXISTS "Allow publishers to apply" ON public.program_applications;
DROP POLICY IF EXISTS "Allow advertisers or admin to update status" ON public.program_applications;

CREATE POLICY "program_applications_select_scoped" ON public.program_applications
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = publisher_id
    OR EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id AND c.advertiser_id = (SELECT auth.uid())
    )
    OR private.is_admin()
  );

CREATE POLICY "program_applications_insert_publisher" ON public.program_applications
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = publisher_id OR private.is_admin());

CREATE POLICY "program_applications_update_advertiser_or_admin" ON public.program_applications
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id AND c.advertiser_id = (SELECT auth.uid())
    )
    OR private.is_admin()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_id AND c.advertiser_id = (SELECT auth.uid())
    )
    OR private.is_admin()
  );

-- 5j. brand_creatives (separate SELECT from writes)
DROP POLICY IF EXISTS "Allow anyone to read brand creatives" ON public.brand_creatives;
DROP POLICY IF EXISTS "Allow advertisers to manage their own creatives" ON public.brand_creatives;

CREATE POLICY "brand_creatives_select_all" ON public.brand_creatives
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "brand_creatives_insert_owner_or_admin" ON public.brand_creatives
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = advertiser_id OR private.is_admin());

CREATE POLICY "brand_creatives_update_owner_or_admin" ON public.brand_creatives
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = advertiser_id OR private.is_admin())
  WITH CHECK ((SELECT auth.uid()) = advertiser_id OR private.is_admin());

CREATE POLICY "brand_creatives_delete_owner_or_admin" ON public.brand_creatives
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = advertiser_id OR private.is_admin());

-- 5k. invoices
DROP POLICY IF EXISTS "Allow public read access or admin access to invoices" ON public.invoices;
DROP POLICY IF EXISTS "Allow advertisers or admin to update invoices" ON public.invoices;
DROP POLICY IF EXISTS "Allow admin or advertisers to insert invoices" ON public.invoices;

CREATE POLICY "invoices_select_owner_or_admin" ON public.invoices
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = advertiser_id OR private.is_admin());

CREATE POLICY "invoices_insert_owner_or_admin" ON public.invoices
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = advertiser_id OR private.is_admin());

CREATE POLICY "invoices_update_owner_or_admin" ON public.invoices
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = advertiser_id OR private.is_admin())
  WITH CHECK ((SELECT auth.uid()) = advertiser_id OR private.is_admin());

-- 5l. system_settings (separate SELECT from writes)
DROP POLICY IF EXISTS "Allow public read access to system settings" ON public.system_settings;
DROP POLICY IF EXISTS "Allow admin to manage system settings" ON public.system_settings;

CREATE POLICY "system_settings_select_all" ON public.system_settings
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "system_settings_insert_admin" ON public.system_settings
  FOR INSERT TO authenticated WITH CHECK (private.is_admin());

CREATE POLICY "system_settings_update_admin" ON public.system_settings
  FOR UPDATE TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin());

CREATE POLICY "system_settings_delete_admin" ON public.system_settings
  FOR DELETE TO authenticated USING (private.is_admin());

-- 5m. traffic_sources
CREATE POLICY "traffic_sources_select_owner_or_admin" ON public.traffic_sources
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = publisher_id OR private.is_admin());

CREATE POLICY "traffic_sources_insert_owner" ON public.traffic_sources
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = publisher_id OR private.is_admin());

CREATE POLICY "traffic_sources_update_owner_or_admin" ON public.traffic_sources
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = publisher_id OR private.is_admin())
  WITH CHECK ((SELECT auth.uid()) = publisher_id OR private.is_admin());

CREATE POLICY "traffic_sources_delete_owner_or_admin" ON public.traffic_sources
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = publisher_id OR private.is_admin());

-- 5n. advertiser_tracking_keys (STRICTLY private to advertiser owner & admin)
CREATE POLICY "tracking_keys_select_owner_or_admin" ON public.advertiser_tracking_keys
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = advertiser_id OR private.is_admin());

CREATE POLICY "tracking_keys_insert_owner_or_admin" ON public.advertiser_tracking_keys
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = advertiser_id OR private.is_admin());

CREATE POLICY "tracking_keys_update_owner_or_admin" ON public.advertiser_tracking_keys
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = advertiser_id OR private.is_admin())
  WITH CHECK ((SELECT auth.uid()) = advertiser_id OR private.is_admin());

-- 5o. coupon_codes
CREATE POLICY "coupon_codes_select_authenticated" ON public.coupon_codes
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = advertiser_id
    OR (SELECT auth.uid()) = publisher_id
    OR publisher_id IS NULL
    OR private.is_admin()
  );

CREATE POLICY "coupon_codes_insert_owner_or_admin" ON public.coupon_codes
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = advertiser_id OR private.is_admin());

CREATE POLICY "coupon_codes_update_owner_or_admin" ON public.coupon_codes
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = advertiser_id OR private.is_admin())
  WITH CHECK ((SELECT auth.uid()) = advertiser_id OR private.is_admin());

CREATE POLICY "coupon_codes_delete_owner_or_admin" ON public.coupon_codes
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = advertiser_id OR private.is_admin());

-- 5p. payout_requests
CREATE POLICY "payout_requests_select_owner_or_admin" ON public.payout_requests
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = publisher_id OR private.is_admin());

CREATE POLICY "payout_requests_update_admin_only" ON public.payout_requests
  FOR UPDATE TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- ============================================================
-- 6. COVERING INDEXES FOR ALL FOREIGN KEYS & HOT QUERIES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_campaigns_advertiser_id ON public.campaigns (advertiser_id);
CREATE INDEX IF NOT EXISTS idx_affiliate_links_campaign_id ON public.affiliate_links (campaign_id);
CREATE INDEX IF NOT EXISTS idx_affiliate_links_publisher_id ON public.affiliate_links (publisher_id);
CREATE INDEX IF NOT EXISTS idx_clicks_link_id ON public.clicks (link_id);
CREATE INDEX IF NOT EXISTS idx_clicks_publisher_created ON public.clicks (publisher_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_clicks_campaign_created ON public.clicks (campaign_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversions_click_id ON public.conversions (click_id);
CREATE INDEX IF NOT EXISTS idx_conversions_publisher_status ON public.conversions (publisher_id, status);
CREATE INDEX IF NOT EXISTS idx_conversions_campaign_created ON public.conversions (campaign_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_profile_created ON public.transactions (profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_program_applications_campaign_id ON public.program_applications (campaign_id);
CREATE INDEX IF NOT EXISTS idx_program_applications_publisher_id ON public.program_applications (publisher_id);
CREATE INDEX IF NOT EXISTS idx_brand_creatives_advertiser_id ON public.brand_creatives (advertiser_id);
CREATE INDEX IF NOT EXISTS idx_invoices_advertiser_id ON public.invoices (advertiser_id);
CREATE INDEX IF NOT EXISTS idx_traffic_sources_publisher_id ON public.traffic_sources (publisher_id);
CREATE INDEX IF NOT EXISTS idx_coupon_codes_advertiser_id ON public.coupon_codes (advertiser_id);
CREATE INDEX IF NOT EXISTS idx_coupon_codes_campaign_id ON public.coupon_codes (campaign_id);
CREATE INDEX IF NOT EXISTS idx_coupon_codes_publisher_id ON public.coupon_codes (publisher_id);
CREATE INDEX IF NOT EXISTS idx_payout_requests_publisher_status ON public.payout_requests (publisher_id, status);
CREATE INDEX IF NOT EXISTS idx_payout_requests_transaction_id ON public.payout_requests (transaction_id);

-- ============================================================
-- 7. DEFAULT PLATFORM EFT BANK SETTINGS
-- ============================================================
INSERT INTO public.system_settings (key, value)
VALUES (
  'platform_bank_details',
  '{"bank_name":"Bendigo Bank","bsb":"633-000","account_number":"Configure in Admin Settings","account_name":"REWARD MATE PTY LTD"}'::jsonb
)
ON CONFLICT (key) DO NOTHING;
