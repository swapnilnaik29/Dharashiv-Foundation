import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.resolve(__dirname, '../..');

// Strictly load environment variables from backend/.env when present (prod hosts inject process.env directly)
dotenv.config({ path: path.join(BACKEND_ROOT, '.env') });

const dbMode = (process.env.DB_MODE || 'supabase').toLowerCase();
const storageMode = (process.env.STORAGE_MODE || (dbMode === 'sqlite' ? 'local' : 'supabase')).toLowerCase();

const parsedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
      .map((o) => o.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  : [];

const supabaseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || '').trim();
const supabaseServiceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

if (dbMode === 'supabase' || storageMode === 'supabase') {
  const missing = [];
  if (!supabaseUrl) missing.push('SUPABASE_URL');
  if (!supabaseAnonKey) missing.push('SUPABASE_ANON_KEY');
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s) for Supabase mode: ${missing.join(', ')}. Configure them in backend/.env or your cloud environment.`
    );
  }
}

export const env = {
  port: parseInt(process.env.PORT || '8080', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  enableCluster: process.env.ENABLE_CLUSTER === 'true',
  dbMode,
  storageMode,
  localDbPath: process.env.SQLITE_DB_PATH || path.join(BACKEND_ROOT, 'local_data', 'dharashiv.db'),
  localBucketDir: process.env.LOCAL_BUCKET_DIR || path.join(BACKEND_ROOT, 'local_buckets'),
  localAuthSecret: process.env.LOCAL_AUTH_SECRET || crypto.randomBytes(32).toString('hex'),
  supabaseUrl,
  supabaseAnonKey,
  supabaseServiceRoleKey,
  allowedOrigins: parsedOrigins,
  storageBuckets: {
    POST_MEDIA: 'post-media',
    RESUMES: 'resumes',
    AVATARS: 'avatars',
    ATTACHMENTS: 'attachments'
  }
};
