-- ==============================================================================
-- Dharashiv Foundation - 03: Row-Level Security (RLS) Policies
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "Active profiles readable by authenticated users"
  ON public.profiles FOR SELECT TO authenticated
  USING (is_active = true OR id = auth.uid() OR public.is_admin());

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

CREATE POLICY "Users can update own profile or admin"
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

-- Categories
CREATE POLICY "Categories readable by authenticated users"
  ON public.categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage categories"
  ON public.categories FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Posts & Media
CREATE POLICY "Posts readable by authenticated users"
  ON public.posts FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users create own posts"
  ON public.posts FOR INSERT TO authenticated WITH CHECK (author_id = auth.uid());
CREATE POLICY "Authors or admins update/delete posts"
  ON public.posts FOR ALL TO authenticated
  USING (author_id = auth.uid() OR public.is_admin())
  WITH CHECK (author_id = auth.uid() OR public.is_admin());

CREATE POLICY "Post media readable by authenticated users"
  ON public.post_media FOR SELECT TO authenticated USING (true);
CREATE POLICY "Post authors insert media"
  ON public.post_media FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.posts WHERE id = post_id AND author_id = auth.uid()));
CREATE POLICY "Post authors or admins delete media"
  ON public.post_media FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.posts WHERE id = post_id AND (author_id = auth.uid() OR public.is_admin())));

-- Likes & Comments
CREATE POLICY "Likes readable by authenticated" ON public.likes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users manage own likes" ON public.likes FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "Comments readable by authenticated" ON public.comments FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users create own comments" ON public.comments FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid());
CREATE POLICY "Authors or admins delete comments" ON public.comments FOR DELETE TO authenticated
  USING (author_id = auth.uid() OR public.is_admin());

-- Connections & Blocking
CREATE POLICY "Participants read own connections"
  ON public.connections FOR SELECT TO authenticated
  USING (requester_id = auth.uid() OR recipient_id = auth.uid());
CREATE POLICY "Users create connection or block"
  ON public.connections FOR INSERT TO authenticated
  WITH CHECK (requester_id = auth.uid());
CREATE POLICY "Participants update connections"
  ON public.connections FOR UPDATE TO authenticated
  USING (requester_id = auth.uid() OR recipient_id = auth.uid());
CREATE POLICY "Participants delete connections"
  ON public.connections FOR DELETE TO authenticated
  USING (requester_id = auth.uid() OR recipient_id = auth.uid());

-- Messaging
CREATE POLICY "Participants read conversations"
  ON public.conversations FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.conversation_participants cp WHERE cp.conversation_id = id AND cp.user_id = auth.uid()));
CREATE POLICY "Authenticated users create conversations"
  ON public.conversations FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Participants update conversation timestamp"
  ON public.conversations FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.conversation_participants cp WHERE cp.conversation_id = id AND cp.user_id = auth.uid()));

CREATE POLICY "Participants read conversation participants"
  ON public.conversation_participants FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.conversation_participants cp WHERE cp.conversation_id = conversation_id AND cp.user_id = auth.uid()));
CREATE POLICY "Authenticated users add participants"
  ON public.conversation_participants FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Participants read messages"
  ON public.messages FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.conversation_participants cp WHERE cp.conversation_id = conversation_id AND cp.user_id = auth.uid()));
CREATE POLICY "Participants send messages"
  ON public.messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid() AND EXISTS (SELECT 1 FROM public.conversation_participants cp WHERE cp.conversation_id = conversation_id AND cp.user_id = auth.uid()));

-- Jobs & Applications
CREATE POLICY "Jobs readable by authenticated users" ON public.jobs FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users create jobs" ON public.jobs FOR INSERT TO authenticated WITH CHECK (poster_id = auth.uid());
CREATE POLICY "Posters or admins manage jobs" ON public.jobs FOR ALL TO authenticated
  USING (poster_id = auth.uid() OR public.is_admin())
  WITH CHECK (poster_id = auth.uid() OR public.is_admin());

CREATE POLICY "Applicants or job posters read applications"
  ON public.job_applications FOR SELECT TO authenticated
  USING (applicant_id = auth.uid() OR public.is_admin() OR EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = job_id AND j.poster_id = auth.uid()));
CREATE POLICY "Applicants submit applications"
  ON public.job_applications FOR INSERT TO authenticated WITH CHECK (applicant_id = auth.uid());
CREATE POLICY "Employers or admins update application status"
  ON public.job_applications FOR UPDATE TO authenticated
  USING (public.is_admin() OR EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = job_id AND j.poster_id = auth.uid()));

-- Events & Registrations
CREATE POLICY "Events readable by authenticated" ON public.events FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage events" ON public.events FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Event registrations readable" ON public.event_registrations FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users register themselves" ON public.event_registrations FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Announcements
CREATE POLICY "Announcements readable" ON public.announcements FOR SELECT TO authenticated
  USING (is_official = true OR author_id = auth.uid() OR public.is_admin());
CREATE POLICY "Users submit announcements" ON public.announcements FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid());
CREATE POLICY "Admins manage announcements" ON public.announcements FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Notifications
CREATE POLICY "Users read own notifications" ON public.notifications FOR SELECT TO authenticated
  USING (recipient_id = auth.uid());
CREATE POLICY "Authenticated users trigger notifications" ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (true);
CREATE POLICY "Users update own notifications" ON public.notifications FOR UPDATE TO authenticated
  USING (recipient_id = auth.uid());

-- Reports & Settings
CREATE POLICY "Reporters or admins read reports" ON public.reports FOR SELECT TO authenticated
  USING (reporter_id = auth.uid() OR public.is_admin());
CREATE POLICY "Users file reports" ON public.reports FOR INSERT TO authenticated
  WITH CHECK (reporter_id = auth.uid());
CREATE POLICY "Admins resolve reports" ON public.reports FOR UPDATE TO authenticated
  USING (public.is_admin());

CREATE POLICY "Settings readable by authenticated" ON public.platform_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage settings" ON public.platform_settings FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
