-- Add brand contact details columns to public.profiles
-- Run this migration in your Supabase SQL Editor

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS contact_email TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS contact_phone TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS contact_role TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS business_address TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS abn TEXT;

-- Ensure admins (either via profiles.user_type = 'admin' or JWT metadata) and profile owners can update profiles
DROP POLICY IF EXISTS "Allow users to update their own profiles or admin updates" ON public.profiles;
CREATE POLICY "Allow users to update their own profiles or admin updates" ON public.profiles
    FOR UPDATE USING (
        auth.uid() = id OR
        coalesce(auth.jwt() -> 'user_metadata' ->> 'user_type', '') = 'admin' OR
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.user_type = 'admin'
        )
    );
