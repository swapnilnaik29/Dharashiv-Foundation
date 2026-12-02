# Supabase Database & Storage Migrations

Run these SQL scripts in **Supabase Dashboard -> SQL Editor** in exact numerical order:

1. `20261028000001_initial_schema.sql` — Creates all 18 relational tables (`profiles`, `categories`, `posts`, `post_media`, `likes`, `comments`, `connections`, `conversations`, `conversation_participants`, `messages`, `jobs`, `job_applications`, `events`, `event_registrations`, `announcements`, `announcement_attachments`, `notifications`, `reports`, `platform_settings`) and indexes.
2. `20261028000002_functions_triggers.sql` — Creates `updated_at` triggers, `handle_new_user()` Google OAuth profile provisioning trigger, like/comment count triggers, connection notification trigger, and `is_admin()` helper.
3. `20261028000003_rls_policies.sql` — Enables Row-Level Security (RLS) and creates access policies across all tables.
4. `20261028000004_seed_data.sql` — Seeds the 10 business categories and initial `platform_settings`.
5. `20261202000005_storage_buckets.sql` — Creates the 4 Supabase Storage buckets (`post-media`, `avatars`, `attachments`, and private `resumes`) along with storage access policies.

Or if using the Supabase CLI:
```bash
supabase link --project-ref <your-project-ref>
supabase db push
```
