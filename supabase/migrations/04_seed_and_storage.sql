-- ==============================================================================
-- Dharashiv Foundation - 04: Seed Data & Supabase Storage Buckets
-- ==============================================================================

-- 1. Seed 10 Regional Industry Categories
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

-- 2. Default Platform Settings
INSERT INTO public.platform_settings (key, value, description)
VALUES (
  'community_guidelines',
  '{"title": "Dharashiv Foundation Code of Conduct", "version": "1.0", "summary": "Foster regional collaboration, respect community heritage, support local entrepreneurs, and prohibit spam or inappropriate content."}'::jsonb,
  'Community standards for posting and networking.'
)
ON CONFLICT (key) DO NOTHING;

-- 3. Create Supabase Storage Buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('post-media', 'post-media', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('attachments', 'attachments', true, 15728640, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('resumes', 'resumes', false, 15728640, ARRAY['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
ON CONFLICT (id) DO NOTHING;

-- 4. Storage Bucket RLS Policies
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

CREATE POLICY "Public read post-media"
  ON storage.objects FOR SELECT TO public USING (bucket_id = 'post-media');
CREATE POLICY "Authenticated upload post-media"
  ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'post-media');
CREATE POLICY "Owner delete post-media"
  ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'post-media' AND auth.uid() = owner);

CREATE POLICY "Public read avatars"
  ON storage.objects FOR SELECT TO public USING (bucket_id = 'avatars');
CREATE POLICY "Authenticated upload avatars"
  ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'avatars');
CREATE POLICY "Owner update delete avatars"
  ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'avatars' AND auth.uid() = owner);

CREATE POLICY "Public read attachments"
  ON storage.objects FOR SELECT TO public USING (bucket_id = 'attachments');
CREATE POLICY "Authenticated upload attachments"
  ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'attachments');

CREATE POLICY "Authenticated upload resumes"
  ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'resumes');
CREATE POLICY "Owner or admin read resumes"
  ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'resumes' AND (auth.uid() = owner OR public.is_admin()));
