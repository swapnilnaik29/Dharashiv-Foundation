-- ==============================================================================
-- Dharashiv Foundation - 09: Add Profile Banner Image URL
-- ==============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS banner_url TEXT;

NOTIFY pgrst, 'reload schema';
