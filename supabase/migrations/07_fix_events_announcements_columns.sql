-- ==============================================================================
-- Dharashiv Foundation - 07: Add Missing Columns on Events & Announcements
-- ==============================================================================

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS attendees_count INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'upcoming';

ALTER TABLE public.event_registrations
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'registered';

ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'approved';

-- Refresh PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';
