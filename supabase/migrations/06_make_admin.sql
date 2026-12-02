-- ==============================================================================
-- Dharashiv Foundation - 06: Promote Admin Account (swapnil29naik@gmail.com)
-- ==============================================================================
-- Ensures the profile exists from auth.users (if already signed in previously)
-- and sets role = 'admin', is_active = true.

INSERT INTO public.profiles (id, email, full_name, avatar_url, profile_type, role, is_active)
SELECT
  u.id,
  u.email,
  COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(u.email, '@', 1)),
  COALESCE(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture', ''),
  'general',
  'admin',
  true
FROM auth.users u
WHERE lower(u.email) = lower('swapnil29naik@gmail.com')
ON CONFLICT (id) DO UPDATE
SET role = 'admin',
    is_active = true;
