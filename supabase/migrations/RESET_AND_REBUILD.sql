-- ==============================================================================
-- Dharashiv Foundation - COMPLETE RESET & REBUILD SQL SCRIPT
-- ==============================================================================
-- WARNING: This script DELETES all existing tables and data in the `public`
-- schema and rebuilds the entire database, triggers, RLS policies, seed data,
-- and Supabase Storage buckets to match the production React + Express app.
-- Run this in Supabase Dashboard -> SQL Editor as a single script.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. DROP EXISTING TRIGGERS, TABLES & FUNCTIONS
-- ------------------------------------------------------------------------------
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

DROP TABLE IF EXISTS public.announcement_attachments CASCADE;
DROP TABLE IF EXISTS public.announcements CASCADE;
DROP TABLE IF EXISTS public.event_registrations CASCADE;
DROP TABLE IF EXISTS public.events CASCADE;
DROP TABLE IF EXISTS public.job_applications CASCADE;
DROP TABLE IF EXISTS public.jobs CASCADE;
DROP TABLE IF EXISTS public.messages CASCADE;
DROP TABLE IF EXISTS public.conversation_participants CASCADE;
DROP TABLE IF EXISTS public.conversations CASCADE;
DROP TABLE IF EXISTS public.connections CASCADE;
DROP TABLE IF EXISTS public.comments CASCADE;
DROP TABLE IF EXISTS public.likes CASCADE;
DROP TABLE IF EXISTS public.post_media CASCADE;
DROP TABLE IF EXISTS public.posts CASCADE;
DROP TABLE IF EXISTS public.notifications CASCADE;
DROP TABLE IF EXISTS public.reports CASCADE;
DROP TABLE IF EXISTS public.platform_settings CASCADE;
DROP TABLE IF EXISTS public.categories CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

DROP FUNCTION IF EXISTS public.handle_updated_at() CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS public.handle_like_count() CASCADE;
DROP FUNCTION IF EXISTS public.handle_comment_count() CASCADE;
DROP FUNCTION IF EXISTS public.handle_connection_notification() CASCADE;
DROP FUNCTION IF EXISTS public.is_admin(UUID) CASCADE;

-- ------------------------------------------------------------------------------
-- 2. EXTENSIONS & TABLES
-- ------------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2.1 Profiles (Strictly 4 profile types: student, professional, business_owner, general)
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone_number TEXT,
    avatar_url TEXT,
    native_village TEXT,
    taluka TEXT CHECK (taluka IN ('Dharashiv', 'Tuljapur', 'Omerga', 'Paranda', 'Bhoom', 'Kalamb', 'Washi', 'Lohara', 'Other')),
    district TEXT NOT NULL DEFAULT 'Dharashiv',
    current_city TEXT,
    profile_type TEXT NOT NULL DEFAULT 'general' CHECK (profile_type IN ('student', 'professional', 'business_owner', 'general')),
    profession TEXT,
    company_name TEXT,
    business_category TEXT,
    business_type TEXT,
    business_description TEXT,
    services_offered TEXT,
    profile_details JSONB NOT NULL DEFAULT '{}'::jsonb,
    networking_interests TEXT[] NOT NULL DEFAULT '{}',
    website_url TEXT,
    linkedin_url TEXT,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin', 'moderator')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    is_profile_completed BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_profiles_taluka ON public.profiles(taluka);
CREATE INDEX idx_profiles_role ON public.profiles(role);
CREATE INDEX idx_profiles_type ON public.profiles(profile_type);
CREATE INDEX idx_profiles_business_category ON public.profiles(business_category);

-- 2.2 Categories
CREATE TABLE public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    icon TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.3 Posts & Post Media
CREATE TABLE public.posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    category TEXT DEFAULT 'General',
    likes_count INT NOT NULL DEFAULT 0,
    comments_count INT NOT NULL DEFAULT 0,
    is_pinned BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_posts_author ON public.posts(author_id);
CREATE INDEX idx_posts_created_at ON public.posts(created_at DESC);

CREATE TABLE public.post_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
    media_url TEXT NOT NULL,
    storage_path TEXT NOT NULL,
    file_type TEXT,
    file_size BIGINT,
    caption TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_post_media_post ON public.post_media(post_id);

-- 2.4 Likes & Comments
CREATE TABLE public.likes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_post_user_like UNIQUE (post_id, user_id)
);

CREATE INDEX idx_likes_post ON public.likes(post_id);
CREATE INDEX idx_likes_user ON public.likes(user_id);

CREATE TABLE public.comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_comments_post ON public.comments(post_id);
CREATE INDEX idx_comments_author ON public.comments(author_id);

-- 2.5 Connections (supports pending, accepted, rejected, blocked)
CREATE TABLE public.connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    requester_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'blocked')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT no_self_connection CHECK (requester_id <> recipient_id),
    CONSTRAINT unique_connection_pair UNIQUE (requester_id, recipient_id)
);

CREATE INDEX idx_connections_requester ON public.connections(requester_id);
CREATE INDEX idx_connections_recipient ON public.connections(recipient_id);
CREATE INDEX idx_connections_status ON public.connections(status);

-- 2.6 Direct Messaging
CREATE TABLE public.conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.conversation_participants (
    conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE public.messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_messages_conversation ON public.messages(conversation_id, created_at ASC);
CREATE INDEX idx_messages_sender ON public.messages(sender_id);

-- 2.7 Jobs & Job Applications
CREATE TABLE public.jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    poster_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    company_name TEXT NOT NULL,
    taluka TEXT NOT NULL,
    location TEXT NOT NULL,
    job_type TEXT NOT NULL CHECK (job_type IN ('Full-time', 'Part-time', 'Contract', 'Remote', 'Internship')),
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    requirements TEXT NOT NULL,
    salary_range TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed', 'draft')),
    applications_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_jobs_poster ON public.jobs(poster_id);
CREATE INDEX idx_jobs_status ON public.jobs(status);
CREATE INDEX idx_jobs_taluka ON public.jobs(taluka);

CREATE TABLE public.job_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
    applicant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    resume_storage_path TEXT NOT NULL,
    resume_filename TEXT NOT NULL,
    cover_letter TEXT,
    status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'under_review', 'shortlisted', 'rejected', 'accepted')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_job_application UNIQUE (job_id, applicant_id)
);

CREATE INDEX idx_job_applications_job ON public.job_applications(job_id);
CREATE INDEX idx_job_applications_applicant ON public.job_applications(applicant_id);

-- 2.8 Events & Registrations
CREATE TABLE public.events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organizer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    event_date TIMESTAMPTZ NOT NULL,
    venue TEXT NOT NULL,
    taluka TEXT NOT NULL,
    category TEXT NOT NULL,
    banner_url TEXT,
    capacity INT,
    attendees_count INT NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'completed', 'cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_events_date ON public.events(event_date);

CREATE TABLE public.event_registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'registered' CHECK (status IN ('registered', 'attended', 'cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_event_registration UNIQUE (event_id, user_id)
);

CREATE INDEX idx_event_registrations_user ON public.event_registrations(user_id);

-- 2.9 Announcements & Attachments
CREATE TABLE public.announcements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected')),
    is_official BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_announcements_status ON public.announcements(status);

CREATE TABLE public.announcement_attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    announcement_id UUID NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
    file_url TEXT NOT NULL,
    storage_path TEXT NOT NULL,
    filename TEXT NOT NULL,
    file_size BIGINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.10 Notifications
CREATE TABLE public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    type TEXT NOT NULL CHECK (type IN ('connection_request', 'connection_accepted', 'post_like', 'post_comment', 'message_received', 'job_update', 'job_announcement', 'event_reminder', 'announcement', 'general')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    link_url TEXT,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_recipient ON public.notifications(recipient_id, is_read, created_at DESC);

-- 2.11 Reports & Moderation Queue
CREATE TABLE public.reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_type TEXT NOT NULL CHECK (target_type IN ('post', 'comment', 'member', 'job')),
    target_id UUID NOT NULL,
    reason TEXT NOT NULL,
    details TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'investigating', 'resolved', 'dismissed')),
    action_taken TEXT,
    resolved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reports_status ON public.reports(status);

-- 2.12 Platform Settings
CREATE TABLE public.platform_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    description TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 3. FUNCTIONS & TRIGGERS
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOR tbl IN
        SELECT table_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND column_name = 'updated_at'
    LOOP
        EXECUTE format('
            DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;
            CREATE TRIGGER trg_%I_updated_at
            BEFORE UPDATE ON public.%I
            FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
        ', tbl, tbl, tbl, tbl);
    END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    user_name TEXT;
    user_avatar TEXT;
BEGIN
    user_name := COALESCE(
        NEW.raw_user_meta_data->>'full_name',
        NEW.raw_user_meta_data->>'name',
        split_part(NEW.email, '@', 1)
    );
    user_avatar := COALESCE(
        NEW.raw_user_meta_data->>'avatar_url',
        NEW.raw_user_meta_data->>'picture',
        ''
    );

    INSERT INTO public.profiles (
        id,
        email,
        full_name,
        avatar_url,
        profile_type,
        role,
        is_active,
        is_profile_completed
    )
    VALUES (
        NEW.id,
        NEW.email,
        user_name,
        user_avatar,
        'general',
        'member',
        true,
        false
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        updated_at = NOW();

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.is_admin(user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = user_id
          AND role = 'admin'
          AND is_active = true
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.handle_like_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE public.posts SET likes_count = likes_count + 1 WHERE id = NEW.post_id;
        INSERT INTO public.notifications (recipient_id, actor_id, type, title, message, link_url)
        SELECT p.author_id, NEW.user_id, 'post_like', 'New Like on your post',
               'Someone liked your post in the community feed.', '/feed?post=' || NEW.post_id
        FROM public.posts p
        WHERE p.id = NEW.post_id AND p.author_id <> NEW.user_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE public.posts SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = OLD.post_id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_likes_count ON public.likes;
CREATE TRIGGER trg_likes_count
    AFTER INSERT OR DELETE ON public.likes
    FOR EACH ROW EXECUTE FUNCTION public.handle_like_count();

CREATE OR REPLACE FUNCTION public.handle_comment_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE public.posts SET comments_count = comments_count + 1 WHERE id = NEW.post_id;
        INSERT INTO public.notifications (recipient_id, actor_id, type, title, message, link_url)
        SELECT p.author_id, NEW.author_id, 'post_comment', 'New Comment on your post',
               'A member commented on your post: "' || substring(NEW.content from 1 for 40) || '..."', '/feed?post=' || NEW.post_id
        FROM public.posts p
        WHERE p.id = NEW.post_id AND p.author_id <> NEW.author_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE public.posts SET comments_count = GREATEST(comments_count - 1, 0) WHERE id = OLD.post_id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_comments_count ON public.comments;
CREATE TRIGGER trg_comments_count
    AFTER INSERT OR DELETE ON public.comments
    FOR EACH ROW EXECUTE FUNCTION public.handle_comment_count();

-- ------------------------------------------------------------------------------
-- 4. ROW-LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------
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
ALTER TABLE public.announcement_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "Profiles viewable by authenticated users" ON public.profiles FOR SELECT TO authenticated USING (is_active = true OR id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid() OR public.is_admin(auth.uid()));

-- Categories
CREATE POLICY "Categories viewable" ON public.categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage categories" ON public.categories FOR ALL TO authenticated USING (public.is_admin(auth.uid()));

-- Posts & Media
CREATE POLICY "Posts viewable" ON public.posts FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users insert posts" ON public.posts FOR INSERT TO authenticated WITH CHECK (author_id = auth.uid());
CREATE POLICY "Authors or admins update posts" ON public.posts FOR UPDATE TO authenticated USING (author_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "Authors or admins delete posts" ON public.posts FOR DELETE TO authenticated USING (author_id = auth.uid() OR public.is_admin(auth.uid()));

CREATE POLICY "Post media viewable" ON public.post_media FOR SELECT TO authenticated USING (true);
CREATE POLICY "Post authors insert media" ON public.post_media FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.author_id = auth.uid()));
CREATE POLICY "Post authors delete media" ON public.post_media FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND (p.author_id = auth.uid() OR public.is_admin(auth.uid()))));

-- Likes & Comments
CREATE POLICY "Likes viewable" ON public.likes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users insert own like" ON public.likes FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users delete own like" ON public.likes FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE POLICY "Comments viewable" ON public.comments FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users insert comments" ON public.comments FOR INSERT TO authenticated WITH CHECK (author_id = auth.uid());
CREATE POLICY "Authors or admins delete comments" ON public.comments FOR DELETE TO authenticated USING (author_id = auth.uid() OR public.is_admin(auth.uid()));

-- Connections
CREATE POLICY "View connections" ON public.connections FOR SELECT TO authenticated USING (requester_id = auth.uid() OR recipient_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "Insert connections" ON public.connections FOR INSERT TO authenticated WITH CHECK (requester_id = auth.uid() AND recipient_id <> auth.uid());
CREATE POLICY "Update connections" ON public.connections FOR UPDATE TO authenticated USING (requester_id = auth.uid() OR recipient_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "Delete connections" ON public.connections FOR DELETE TO authenticated USING (requester_id = auth.uid() OR recipient_id = auth.uid() OR public.is_admin(auth.uid()));

-- Messaging
CREATE POLICY "View conversations" ON public.conversations FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.conversation_participants cp WHERE cp.conversation_id = id AND cp.user_id = auth.uid()) OR public.is_admin(auth.uid()));
CREATE POLICY "Create conversations" ON public.conversations FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "View participants" ON public.conversation_participants FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.conversation_participants cp WHERE cp.conversation_id = conversation_id AND cp.user_id = auth.uid()) OR public.is_admin(auth.uid()));
CREATE POLICY "Insert participants" ON public.conversation_participants FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "View messages" ON public.messages FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.conversation_participants cp WHERE cp.conversation_id = messages.conversation_id AND cp.user_id = auth.uid()) OR public.is_admin(auth.uid()));
CREATE POLICY "Send messages" ON public.messages FOR INSERT TO authenticated WITH CHECK (sender_id = auth.uid());

-- Jobs & Applications
CREATE POLICY "Jobs viewable" ON public.jobs FOR SELECT TO authenticated USING (status = 'active' OR poster_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "Post jobs" ON public.jobs FOR INSERT TO authenticated WITH CHECK (poster_id = auth.uid());
CREATE POLICY "Posters or admins manage jobs" ON public.jobs FOR ALL TO authenticated USING (poster_id = auth.uid() OR public.is_admin(auth.uid()));

CREATE POLICY "View applications" ON public.job_applications FOR SELECT TO authenticated USING (applicant_id = auth.uid() OR EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = job_id AND j.poster_id = auth.uid()) OR public.is_admin(auth.uid()));
CREATE POLICY "Apply for job" ON public.job_applications FOR INSERT TO authenticated WITH CHECK (applicant_id = auth.uid());
CREATE POLICY "Update application status" ON public.job_applications FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = job_id AND j.poster_id = auth.uid()) OR public.is_admin(auth.uid()));

-- Events & Registrations
CREATE POLICY "Events viewable" ON public.events FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins or organizers manage events" ON public.events FOR ALL TO authenticated USING (organizer_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "View event registrations" ON public.event_registrations FOR SELECT TO authenticated USING (user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_id AND e.organizer_id = auth.uid()) OR public.is_admin(auth.uid()));
CREATE POLICY "Register for event" ON public.event_registrations FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- Announcements
CREATE POLICY "View announcements" ON public.announcements FOR SELECT TO authenticated USING (status = 'approved' OR author_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "Submit announcements" ON public.announcements FOR INSERT TO authenticated WITH CHECK (author_id = auth.uid());
CREATE POLICY "Manage announcements" ON public.announcements FOR ALL TO authenticated USING (author_id = auth.uid() OR public.is_admin(auth.uid()));

-- Notifications
CREATE POLICY "View notifications" ON public.notifications FOR SELECT TO authenticated USING (recipient_id = auth.uid());
CREATE POLICY "Update notifications" ON public.notifications FOR UPDATE TO authenticated USING (recipient_id = auth.uid());

-- Reports & Platform Settings
CREATE POLICY "View reports" ON public.reports FOR SELECT TO authenticated USING (reporter_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "Submit reports" ON public.reports FOR INSERT TO authenticated WITH CHECK (reporter_id = auth.uid());
CREATE POLICY "Admins update reports" ON public.reports FOR UPDATE TO authenticated USING (public.is_admin(auth.uid()));

CREATE POLICY "View platform settings" ON public.platform_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins modify settings" ON public.platform_settings FOR ALL TO authenticated USING (public.is_admin(auth.uid()));

-- ------------------------------------------------------------------------------
-- 5. SEED DATA (Categories & Platform Settings)
-- ------------------------------------------------------------------------------
INSERT INTO public.categories (name, slug, description, icon) VALUES
('Agriculture & Agri-Tech', 'agriculture-agri-tech', 'Farming, organic produce, drip irrigation, agri-processing, dairy, and cold storage.', 'seedling'),
('Manufacturing & Engineering', 'manufacturing-engineering', 'Industrial fabrications, auto parts, textile manufacturing, and metal works.', 'factory'),
('Information Technology & Software', 'information-technology', 'Web development, mobile apps, IT consulting, cloud infrastructure, and AI solutions.', 'laptop'),
('Healthcare & Pharmaceuticals', 'healthcare-pharmaceuticals', 'Hospitals, medical clinics, pathology labs, diagnostics, and pharmaceutical supply.', 'hospital'),
('Education & Skill Training', 'education-skill-training', 'Schools, coaching academies, technical vocational institutes, and competitive exam centers.', 'graduation-cap'),
('Retail & Wholesale Trade', 'retail-wholesale', 'Consumer goods, electronics, hardware, textiles, and FMCG wholesale distribution.', 'shopping-bag'),
('Renewable Energy & Solar', 'renewable-energy', 'Solar rooftop installations, bio-energy, solar water pumps, and clean energy systems.', 'sun'),
('Construction & Real Estate', 'construction-real-estate', 'Civil construction, architectural design, building materials, and land development.', 'building'),
('Hospitality & Tourism', 'hospitality-tourism', 'Hotels, heritage tourism, pilgrimage services around Tuljapur, and restaurants.', 'utensils'),
('Professional & Financial Services', 'financial-services', 'Chartered accountants, legal advisors, taxation consultants, and insurance services.', 'briefcase')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.platform_settings (key, value, description) VALUES
('community_guidelines', '{"title": "Dharashiv Foundation Code of Conduct", "version": "1.0", "summary": "Foster regional collaboration, respect community heritage, support local entrepreneurs, and prohibit spam or inappropriate content."}', 'Community standards for posting and networking.'),
('feature_flags', '{"enable_direct_messaging": true, "enable_job_board": true, "require_profile_completion": true}', 'Core platform flags.'),
('region_talukas', '["Dharashiv", "Tuljapur", "Omerga", "Paranda", "Bhoom", "Kalamb", "Washi", "Lohara"]', 'Official talukas of Dharashiv district.')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

-- ------------------------------------------------------------------------------
-- 6. SUPABASE STORAGE BUCKETS & POLICIES
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('post-media', 'post-media', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('attachments', 'attachments', true, 15728640, ARRAY['application/pdf', 'image/jpeg', 'image/png']),
  ('resumes', 'resumes', false, 15728640, ARRAY['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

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

CREATE POLICY "Auth users upload post-media" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'post-media');
CREATE POLICY "Public view post-media" ON storage.objects FOR SELECT TO public USING (bucket_id = 'post-media');
CREATE POLICY "Auth users delete post-media" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'post-media' AND (auth.uid() = owner OR public.is_admin(auth.uid())));

CREATE POLICY "Auth users upload avatars" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'avatars');
CREATE POLICY "Public view avatars" ON storage.objects FOR SELECT TO public USING (bucket_id = 'avatars');
CREATE POLICY "Auth users update avatars" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'avatars' AND auth.uid() = owner);

CREATE POLICY "Auth users upload attachments" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'attachments');
CREATE POLICY "Public view attachments" ON storage.objects FOR SELECT TO public USING (bucket_id = 'attachments');

CREATE POLICY "Applicants upload resumes" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'resumes');
CREATE POLICY "Authorized view resumes" ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'resumes'
  AND (
    auth.uid() = owner
    OR public.is_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.job_applications ja
      JOIN public.jobs j ON j.id = ja.job_id
      WHERE ja.resume_storage_path = name
        AND (ja.applicant_id = auth.uid() OR j.poster_id = auth.uid())
    )
  )
);
