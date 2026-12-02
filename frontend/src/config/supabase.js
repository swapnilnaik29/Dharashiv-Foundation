import { createClient } from '@supabase/supabase-js';
import { APP_ENV, hasSupabaseConfig } from './env';

let cachedClient = null;

export function getSupabaseClient() {
  if (!hasSupabaseConfig()) return null;
  if (!cachedClient) {
    cachedClient = createClient(APP_ENV.SUPABASE_URL, APP_ENV.SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  }
  return cachedClient;
}
