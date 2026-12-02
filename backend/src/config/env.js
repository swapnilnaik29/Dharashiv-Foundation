import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.resolve(__dirname, '../..');

// Strictly load environment variables from backend/.env only
dotenv.config({ path: path.join(BACKEND_ROOT, '.env') });

const DEFAULT_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://dharashiv-foundation-seven.vercel.app'
];

const parsedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
  : DEFAULT_ORIGINS;

const dbMode = (process.env.DB_MODE || 'supabase').toLowerCase();
const storageMode = (process.env.STORAGE_MODE || (dbMode === 'sqlite' ? 'local' : 'supabase')).toLowerCase();

export const env = {
  port: parseInt(process.env.PORT || '8080', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  enableCluster: process.env.ENABLE_CLUSTER === 'true',
  dbMode,
  storageMode,
  localDbPath: process.env.SQLITE_DB_PATH || path.join(BACKEND_ROOT, 'local_data', 'dharashiv.db'),
  localBucketDir: process.env.LOCAL_BUCKET_DIR || path.join(BACKEND_ROOT, 'local_buckets'),
  localAuthSecret: process.env.LOCAL_AUTH_SECRET || 'dharashiv-local-dev-secret-change-in-prod',
  supabaseUrl: process.env.SUPABASE_URL || 'https://oikkzgcdsianrlnmctdu.supabase.co',
  supabaseAnonKey:
    process.env.SUPABASE_ANON_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9pa2t6Z2Nkc2lhbnJsbm1jdGR1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMxODEwNzMsImV4cCI6MjEwODc1NzA3M30.5Z33vESrMA-WN-Lfgb_hmnBD0PJ8KOcG6rGA85m1fUA',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  allowedOrigins: parsedOrigins,
  storageBuckets: {
    POST_MEDIA: 'post-media',
    RESUMES: 'resumes',
    AVATARS: 'avatars',
    ATTACHMENTS: 'attachments'
  }
};
