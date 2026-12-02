import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

const needsSupabase = env.dbMode === 'supabase' || env.storageMode === 'supabase';

// Public client used to verify user JWT tokens with Supabase Auth
export const supabaseAuth =
  env.supabaseUrl && env.supabaseAnonKey
    ? createClient(env.supabaseUrl, env.supabaseAnonKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      })
    : null;

// Privileged admin client (bypasses RLS after backend middleware verifies auth & permissions)
export const supabaseAdmin =
  env.supabaseUrl && env.supabaseServiceRoleKey
    ? createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      })
    : null;

if (needsSupabase && !supabaseAdmin) {
  console.warn(
    '⚠️  SUPABASE_SERVICE_ROLE_KEY is not set. Falling back to user-scoped JWT client; privileged/cross-user operations (messaging participant setup, admin moderation, signed resume URLs) require SUPABASE_SERVICE_ROLE_KEY.'
  );
}

/**
 * Creates a Supabase client scoped to the requesting user's JWT.
 */
export function createUserClient(accessToken) {
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    throw new Error('Supabase client is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY.');
  }
  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  });
}

/**
 * Returns the admin client when configured, or falls back to the user-scoped client.
 */
export function getDbClient(req) {
  if (supabaseAdmin) return supabaseAdmin;
  if (req?.accessToken) return createUserClient(req.accessToken);
  if (supabaseAuth) return supabaseAuth;
  throw new Error('Supabase client is not configured.');
}
