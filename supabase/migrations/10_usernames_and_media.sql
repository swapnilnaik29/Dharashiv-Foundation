-- ==============================================================================
-- Dharashiv Foundation - 10: Unique Usernames, Open Locations, Event/Announcement Media
-- ==============================================================================

-- 1. Add unique NOT NULL username to public.profiles (auto-backfill existing rows)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username TEXT;

UPDATE public.profiles
SET username = lower(
  regexp_replace(split_part(email, '@', 1), '[^a-zA-Z0-9_]', '', 'g')
) || '_' || substr(replace(id::text, '-', ''), 1, 6)
WHERE username IS NULL OR trim(username) = '';

ALTER TABLE public.profiles
  ALTER COLUMN username SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_unique
  ON public.profiles (lower(username));

-- 2. Allow any place/taluka/city/district name (remove Dharashiv-only CHECK constraints)
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_taluka_check;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_taluka_check;

-- 3. Add media_url to announcements (events already has banner_url)
ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS media_url TEXT;

-- 4. Update signup trigger so every new user gets a unique non-null username
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base_handle TEXT;
  generated_username TEXT;
BEGIN
  base_handle := lower(regexp_replace(split_part(NEW.email, '@', 1), '[^a-zA-Z0-9_]', '', 'g'));
  IF length(base_handle) < 3 THEN
    base_handle := 'member';
  END IF;
  generated_username := left(base_handle, 20) || '_' || substr(replace(NEW.id::text, '-', ''), 1, 6);

  INSERT INTO public.profiles (id, email, username, full_name, avatar_url, profile_type)
  VALUES (
    NEW.id,
    NEW.email,
    generated_username,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture', ''),
    'general'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

NOTIFY pgrst, 'reload schema';
