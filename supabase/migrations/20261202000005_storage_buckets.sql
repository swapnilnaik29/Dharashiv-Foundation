-- ==============================================================================
-- Dharashiv Foundation - Supabase Storage Buckets & Policies
-- Migration: 20261202000005_storage_buckets.sql
-- ==============================================================================

-- 1. Create or Update Storage Buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'post-media',
    'post-media',
    true,
    10485760, -- 10 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  ),
  (
    'avatars',
    'avatars',
    true,
    5242880, -- 5 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'attachments',
    'attachments',
    true,
    15728640, -- 15 MB
    ARRAY['application/pdf', 'image/jpeg', 'image/png']
  ),
  (
    'resumes',
    'resumes',
    false, -- Private bucket for candidate resumes (served via signed URLs)
    15728640, -- 15 MB
    ARRAY['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Drop existing storage policies if re-running
DROP POLICY IF EXISTS "Auth users upload post-media" ON storage.objects;
DROP POLICY IF EXISTS "Public view post-media" ON storage.objects;
DROP POLICY IF EXISTS "Auth users delete post-media" ON storage.objects;
DROP POLICY IF EXISTS "Auth users upload avatars" ON storage.objects;
DROP POLICY IF EXISTS "Public view avatars" ON storage.objects;
DROP POLICY IF EXISTS "Auth users update avatars" ON storage.objects;
DROP POLICY IF EXISTS "Auth users upload attachments" ON storage.objects;
DROP POLICY IF EXISTS "Public view attachments" ON storage.objects;
DROP POLICY IF EXISTS "Applicants upload resumes" ON storage.objects;
DROP POLICY IF EXISTS "Authorized view resumes" ON storage.objects;

-- 3. Post Media Policies
CREATE POLICY "Auth users upload post-media"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'post-media');

CREATE POLICY "Public view post-media"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'post-media');

CREATE POLICY "Auth users delete post-media"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'post-media' AND (auth.uid() = owner OR public.is_admin(auth.uid())));

-- 4. Avatar Policies
CREATE POLICY "Auth users upload avatars"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'avatars');

CREATE POLICY "Public view avatars"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'avatars');

CREATE POLICY "Auth users update avatars"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'avatars' AND auth.uid() = owner);

-- 5. Attachments Policies
CREATE POLICY "Auth users upload attachments"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'attachments');

CREATE POLICY "Public view attachments"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'attachments');

-- 6. Private Resumes Policies
CREATE POLICY "Applicants upload resumes"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'resumes');

CREATE POLICY "Authorized view resumes"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'resumes'
  AND (
    auth.uid() = owner
    OR public.is_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.job_applications ja
      JOIN public.jobs j ON j.id = ja.job_id
      WHERE ja.resume_storage_path = name
        AND (ja.applicant_id = auth.uid() OR j.poster_id = auth.uid())
    )
  )
);
