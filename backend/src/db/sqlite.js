import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { env } from '../config/env.js';

let dbInstance = null;

const SEED_CATEGORIES = [
  ['Agriculture & Agri-Tech', 'agriculture-agri-tech', 'Farming, organic produce, drip irrigation, agri-processing, dairy, and cold storage.', 'seedling'],
  ['Manufacturing & Engineering', 'manufacturing-engineering', 'Industrial fabrications, auto parts, textile manufacturing, and metal works.', 'factory'],
  ['Information Technology & Software', 'information-technology', 'Web development, mobile apps, IT consulting, cloud infrastructure, and AI solutions.', 'laptop'],
  ['Healthcare & Pharmaceuticals', 'healthcare-pharmaceuticals', 'Hospitals, medical clinics, pathology labs, diagnostics, and pharmaceutical supply.', 'hospital'],
  ['Education & Skill Training', 'education-skill-training', 'Schools, coaching academies, technical vocational institutes, and competitive exam centers.', 'graduation-cap'],
  ['Retail & Wholesale Trade', 'retail-wholesale', 'Consumer goods, electronics, hardware, textiles, and FMCG wholesale distribution.', 'shopping-bag'],
  ['Renewable Energy & Solar', 'renewable-energy', 'Solar rooftop installations, bio-energy, solar water pumps, and clean energy systems.', 'sun'],
  ['Construction & Real Estate', 'construction-real-estate', 'Civil construction, architectural design, building materials, and land development.', 'building'],
  ['Hospitality & Tourism', 'hospitality-tourism', 'Hotels, heritage tourism, pilgrimage services around Tuljapur, and restaurants.', 'utensils'],
  ['Professional & Financial Services', 'financial-services', 'Chartered accountants, legal advisors, taxation consultants, and insurance services.', 'briefcase']
];

export function getSqliteDb() {
  if (dbInstance) return dbInstance;

  const dir = path.dirname(env.localDbPath);
  fs.mkdirSync(dir, { recursive: true });

  const db = new DatabaseSync(env.localDbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      username TEXT UNIQUE,
      email TEXT NOT NULL UNIQUE,
      phone_number TEXT,
      avatar_url TEXT,
      banner_url TEXT,
      native_village TEXT,
      taluka TEXT,
      district TEXT NOT NULL DEFAULT 'Dharashiv',
      current_city TEXT,
      profile_type TEXT NOT NULL DEFAULT 'general',
      profession TEXT,
      company_name TEXT,
      business_category TEXT,
      business_type TEXT,
      business_description TEXT,
      services_offered TEXT,
      profile_details TEXT DEFAULT '{}',
      networking_interests TEXT DEFAULT '[]',
      website_url TEXT,
      linkedin_url TEXT,
      role TEXT NOT NULL DEFAULT 'member',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_profile_completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT,
      icon TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      author_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      category TEXT DEFAULT 'General',
      likes_count INTEGER NOT NULL DEFAULT 0,
      comments_count INTEGER NOT NULL DEFAULT 0,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS post_media (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      media_url TEXT NOT NULL,
      storage_path TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS likes (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE(post_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      author_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS connections (
      id TEXT PRIMARY KEY,
      requester_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      recipient_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(requester_id, recipient_id)
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conversation_participants (
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      last_read_at TEXT NOT NULL,
      PRIMARY KEY (conversation_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      content TEXT NOT NULL DEFAULT '',
      attachment_url TEXT,
      attachment_type TEXT,
      attachment_name TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      poster_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      company_name TEXT NOT NULL,
      taluka TEXT,
      location TEXT NOT NULL,
      job_type TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      description TEXT NOT NULL,
      requirements TEXT NOT NULL DEFAULT '',
      salary_range TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      applications_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS job_applications (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      applicant_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      resume_storage_path TEXT NOT NULL,
      resume_filename TEXT NOT NULL,
      cover_letter TEXT,
      status TEXT NOT NULL DEFAULT 'submitted',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(job_id, applicant_id)
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      organizer_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      event_date TEXT NOT NULL,
      venue TEXT NOT NULL,
      taluka TEXT NOT NULL,
      category TEXT NOT NULL,
      capacity INTEGER,
      event_cost TEXT NOT NULL DEFAULT 'Free',
      attendees_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'upcoming',
      banner_url TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS event_registrations (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'registered',
      created_at TEXT NOT NULL,
      UNIQUE(event_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id TEXT PRIMARY KEY,
      author_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'normal',
      status TEXT NOT NULL DEFAULT 'approved',
      media_url TEXT,
      is_official INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      recipient_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      actor_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link_url TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      reporter_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      details TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      action_taken TEXT,
      resolved_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      description TEXT,
      updated_at TEXT NOT NULL
    );
  `);

  // Seed categories & default settings if empty
  const now = new Date().toISOString();
  const insertCat = db.prepare(
    'INSERT OR IGNORE INTO categories (id, name, slug, description, icon, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  for (const [name, slug, desc, icon] of SEED_CATEGORIES) {
    insertCat.run(`cat-${slug}`, name, slug, desc, icon, now);
  }

  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO platform_settings (key, value, description, updated_at) VALUES (?, ?, ?, ?)'
  );
  insertSetting.run(
    'community_guidelines',
    JSON.stringify({
      title: 'Dharashiv Foundation Code of Conduct',
      version: '1.0',
      summary:
        'Foster regional collaboration, respect community heritage, support local entrepreneurs, and prohibit spam or inappropriate content.'
    }),
    'Community standards for posting and networking.',
    now
  );

  // Safe column migrations for existing local SQLite databases
  const profileCols = db.prepare('PRAGMA table_info(profiles)').all().map((c) => c.name);
  if (!profileCols.includes('phone_number')) {
    db.exec('ALTER TABLE profiles ADD COLUMN phone_number TEXT;');
  }
  if (!profileCols.includes('profile_type')) {
    db.exec("ALTER TABLE profiles ADD COLUMN profile_type TEXT NOT NULL DEFAULT 'general';");
  }
  if (!profileCols.includes('profile_details')) {
    db.exec("ALTER TABLE profiles ADD COLUMN profile_details TEXT DEFAULT '{}';");
  }
  if (!profileCols.includes('banner_url')) {
    db.exec('ALTER TABLE profiles ADD COLUMN banner_url TEXT;');
  }
  if (!profileCols.includes('username')) {
    db.exec('ALTER TABLE profiles ADD COLUMN username TEXT;');
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_unique ON profiles(lower(username));');
  }

  const eventCols2 = db.prepare('PRAGMA table_info(events)').all().map((c) => c.name);
  if (!eventCols2.includes('banner_url')) {
    db.exec('ALTER TABLE events ADD COLUMN banner_url TEXT;');
  }
  const annCols = db.prepare('PRAGMA table_info(announcements)').all().map((c) => c.name);
  if (!annCols.includes('media_url')) {
    db.exec('ALTER TABLE announcements ADD COLUMN media_url TEXT;');
  }

  const msgCols = db.prepare('PRAGMA table_info(messages)').all().map((c) => c.name);
  if (!msgCols.includes('attachment_url')) {
    db.exec('ALTER TABLE messages ADD COLUMN attachment_url TEXT;');
  }
  if (!msgCols.includes('attachment_type')) {
    db.exec('ALTER TABLE messages ADD COLUMN attachment_type TEXT;');
  }
  if (!msgCols.includes('attachment_name')) {
    db.exec('ALTER TABLE messages ADD COLUMN attachment_name TEXT;');
  }

  const eventCols = db.prepare('PRAGMA table_info(events)').all().map((c) => c.name);
  if (!eventCols.includes('event_cost')) {
    db.exec("ALTER TABLE events ADD COLUMN event_cost TEXT NOT NULL DEFAULT 'Free';");
  }

  dbInstance = db;
  console.log(`🗄️  Local SQLite database ready at: ${env.localDbPath}`);
  return dbInstance;
}

export function closeSqliteDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
