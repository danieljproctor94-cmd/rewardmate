-- ============================================================
-- Reward Mate — Admin-Only Lead Pipeline CRM Schema & Triggers
-- Routes ALL Contact Form messages & Business Account Applications
-- automatically into public.admin_leads (accessible to Admins only).
-- ============================================================

CREATE TABLE IF NOT EXISTS public.admin_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('contact_form', 'business_application', 'manual')),
  source_ref_id text UNIQUE,
  stage text NOT NULL DEFAULT 'new' CHECK (stage IN ('new', 'contacted', 'qualified', 'proposal', 'won', 'lost')),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  company_name text NOT NULL DEFAULT '',
  contact_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text DEFAULT '',
  website text DEFAULT '',
  category text DEFAULT '',
  inquiry_type text DEFAULT '',
  estimated_value numeric(12, 2) NOT NULL DEFAULT 0,
  message text DEFAULT '',
  notes jsonb NOT NULL DEFAULT '[]'::jsonb,
  next_follow_up date,
  linked_profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  linked_inquiry_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_leads_stage ON public.admin_leads(stage, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_leads_source ON public.admin_leads(source);
CREATE INDEX IF NOT EXISTS idx_admin_leads_profile ON public.admin_leads(linked_profile_id);

ALTER TABLE public.admin_leads ENABLE ROW LEVEL SECURITY;

-- Admin-ONLY access (never exposed to publishers, advertisers, or anon)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'admin_leads' AND policyname = 'Admins manage admin_leads'
  ) THEN
    CREATE POLICY "Admins manage admin_leads"
      ON public.admin_leads
      FOR ALL
      TO authenticated
      USING (private.is_admin())
      WITH CHECK (private.is_admin());
  END IF;
END $$;

-- Trigger 1: Auto-ingest every Contact Form inquiry into admin_leads
CREATE OR REPLACE FUNCTION public.sync_contact_inquiry_to_lead()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.admin_leads (
    source, source_ref_id, stage, priority,
    company_name, contact_name, email, phone,
    inquiry_type, message, linked_inquiry_id, created_at
  )
  VALUES (
    'contact_form',
    'inq:' || NEW.id,
    CASE WHEN COALESCE(NEW.replied, false) THEN 'contacted' ELSE 'new' END,
    CASE WHEN LOWER(COALESCE(NEW.inquiry_type, '')) = 'advertiser' THEN 'high' ELSE 'medium' END,
    COALESCE(NULLIF(TRIM(NEW.company), ''), NEW.full_name),
    COALESCE(NEW.full_name, ''),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.phone, ''),
    COALESCE(NEW.inquiry_type, 'general'),
    COALESCE(NEW.message, ''),
    NEW.id,
    COALESCE(NEW.created_at, now())
  )
  ON CONFLICT (source_ref_id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.sync_contact_inquiry_to_lead() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_sync_contact_inquiry_to_lead'
      AND tgrelid = 'public.contact_inquiries'::regclass
  ) THEN
    CREATE TRIGGER trg_sync_contact_inquiry_to_lead
      AFTER INSERT ON public.contact_inquiries
      FOR EACH ROW
      EXECUTE FUNCTION public.sync_contact_inquiry_to_lead();
  END IF;
END $$;

-- Trigger 2: Auto-ingest every Business / Advertiser account application into admin_leads
CREATE OR REPLACE FUNCTION public.sync_advertiser_profile_to_lead()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.user_type = 'advertiser' THEN
    INSERT INTO public.admin_leads (
      source, source_ref_id, stage, priority,
      company_name, contact_name, email, phone, website,
      category, inquiry_type, message, linked_profile_id, created_at
    )
    VALUES (
      'business_application',
      'adv:' || NEW.id::text,
      CASE
        WHEN NEW.approval_status = 'approved' THEN 'won'
        WHEN NEW.approval_status = 'rejected' THEN 'lost'
        ELSE 'new'
      END,
      'high',
      COALESCE(NULLIF(TRIM(NEW.business_name), ''), COALESCE(NEW.full_name, NEW.email)),
      COALESCE(NEW.full_name, ''),
      COALESCE(NULLIF(TRIM(NEW.contact_email), ''), NEW.email),
      COALESCE(NEW.contact_phone, ''),
      COALESCE(NEW.website, ''),
      COALESCE(NEW.channels, ''),
      'advertiser_application',
      'Business account application' || CASE WHEN COALESCE(NEW.traffic, '') <> '' THEN ' · Est. monthly budget: ' || NEW.traffic ELSE '' END,
      NEW.id,
      COALESCE(NEW.created_at, now())
    )
    ON CONFLICT (source_ref_id) DO UPDATE SET
      company_name = COALESCE(NULLIF(TRIM(EXCLUDED.company_name), ''), public.admin_leads.company_name),
      contact_name = COALESCE(NULLIF(TRIM(EXCLUDED.contact_name), ''), public.admin_leads.contact_name),
      phone = COALESCE(NULLIF(TRIM(EXCLUDED.phone), ''), public.admin_leads.phone),
      website = COALESCE(NULLIF(TRIM(EXCLUDED.website), ''), public.admin_leads.website),
      category = COALESCE(NULLIF(TRIM(EXCLUDED.category), ''), public.admin_leads.category),
      updated_at = now();
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.sync_advertiser_profile_to_lead() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_sync_advertiser_profile_to_lead'
      AND tgrelid = 'public.profiles'::regclass
  ) THEN
    CREATE TRIGGER trg_sync_advertiser_profile_to_lead
      AFTER INSERT OR UPDATE ON public.profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.sync_advertiser_profile_to_lead();
  END IF;
END $$;

-- Backfill existing contact inquiries and advertiser profiles into admin_leads
INSERT INTO public.admin_leads (
  source, source_ref_id, stage, priority,
  company_name, contact_name, email, phone,
  inquiry_type, message, linked_inquiry_id, created_at
)
SELECT
  'contact_form',
  'inq:' || id,
  CASE WHEN COALESCE(replied, false) THEN 'contacted' ELSE 'new' END,
  CASE WHEN LOWER(COALESCE(inquiry_type, '')) = 'advertiser' THEN 'high' ELSE 'medium' END,
  COALESCE(NULLIF(TRIM(company), ''), full_name),
  COALESCE(full_name, ''),
  COALESCE(email, ''),
  COALESCE(phone, ''),
  COALESCE(inquiry_type, 'general'),
  COALESCE(message, ''),
  id,
  COALESCE(created_at, now())
FROM public.contact_inquiries
ON CONFLICT (source_ref_id) DO NOTHING;

INSERT INTO public.admin_leads (
  source, source_ref_id, stage, priority,
  company_name, contact_name, email, phone, website,
  category, inquiry_type, message, linked_profile_id, created_at
)
SELECT
  'business_application',
  'adv:' || id::text,
  CASE
    WHEN approval_status = 'approved' THEN 'won'
    WHEN approval_status = 'rejected' THEN 'lost'
    ELSE 'new'
  END,
  'high',
  COALESCE(NULLIF(TRIM(business_name), ''), COALESCE(full_name, email)),
  COALESCE(full_name, ''),
  COALESCE(NULLIF(TRIM(contact_email), ''), email),
  COALESCE(contact_phone, ''),
  COALESCE(website, ''),
  COALESCE(channels, ''),
  'advertiser_application',
  'Business account application' || CASE WHEN COALESCE(traffic, '') <> '' THEN ' · Est. monthly budget: ' || traffic ELSE '' END,
  id,
  COALESCE(created_at, now())
FROM public.profiles
WHERE user_type = 'advertiser'
ON CONFLICT (source_ref_id) DO NOTHING;
