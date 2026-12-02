-- ==============================================================================
-- Dharashiv Foundation - 05: Chat Photo/PDF Attachments, Message/Chat Deletion & Open Job Locations
-- ==============================================================================

-- 1. Add attachment columns to public.messages
ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS attachment_url TEXT,
  ADD COLUMN IF NOT EXISTS attachment_type TEXT CHECK (attachment_type IN ('image', 'pdf') OR attachment_type IS NULL),
  ADD COLUMN IF NOT EXISTS attachment_name TEXT;

-- 2. Allow senders to delete their own messages & participants to delete conversations
DROP POLICY IF EXISTS "Senders delete own messages" ON public.messages;
CREATE POLICY "Senders delete own messages"
  ON public.messages FOR DELETE TO authenticated
  USING (sender_id = auth.uid());

DROP POLICY IF EXISTS "Participants delete conversations" ON public.conversations;
CREATE POLICY "Participants delete conversations"
  ON public.conversations FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.conversation_participants cp
      WHERE cp.conversation_id = id AND cp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Participants delete conversation_participants" ON public.conversation_participants;
CREATE POLICY "Participants delete conversation_participants"
  ON public.conversation_participants FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.conversation_participants cp
      WHERE cp.conversation_id = conversation_id AND cp.user_id = auth.uid()
    )
  );

-- 3. Allow any place/taluka name in jobs (do not restrict jobs to Dharashiv talukas)
ALTER TABLE public.jobs DROP CONSTRAINT IF EXISTS jobs_taluka_check;
