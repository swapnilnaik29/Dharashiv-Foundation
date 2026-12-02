-- ==============================================================================
-- Dharashiv Foundation - 08: Add Event Cost (Free or Paid in Rs)
-- ==============================================================================

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS event_cost TEXT NOT NULL DEFAULT 'Free';

NOTIFY pgrst, 'reload schema';
