-- ==============================================================================
-- Dharashiv Foundation - 00: DROP ENTIRE DATABASE SCHEMA & STORAGE
-- ==============================================================================
-- WARNING: This permanently deletes ALL tables, data, functions, triggers,
-- policies, and storage objects in the `public` schema and app buckets.
-- Run this ONLY when you want a completely clean slate before running 01 -> 04.
-- ==============================================================================

-- 1. Remove auth.users signup trigger if present
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- 2. Drop and recreate the entire `public` schema cleanly
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;

-- 3. Restore standard Supabase schema permissions
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON SCHEMA public TO postgres, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO anon;

-- 4. Remove app storage policies, objects, and buckets (if they exist)
DROP POLICY IF EXISTS "Public read post-media" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated upload post-media" ON storage.objects;
DROP POLICY IF EXISTS "Owner delete post-media" ON storage.objects;
DROP POLICY IF EXISTS "Public read avatars" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated upload avatars" ON storage.objects;
DROP POLICY IF EXISTS "Owner update delete avatars" ON storage.objects;
DROP POLICY IF EXISTS "Public read attachments" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated upload attachments" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated upload resumes" ON storage.objects;
DROP POLICY IF EXISTS "Owner or admin read resumes" ON storage.objects;

DELETE FROM storage.objects WHERE bucket_id IN ('post-media', 'avatars', 'attachments', 'resumes');
DELETE FROM storage.buckets WHERE id IN ('post-media', 'avatars', 'attachments', 'resumes');
