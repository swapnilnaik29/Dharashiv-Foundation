/* global __APP_ENV__ */

function normalizeApiUrl(raw) {
  const clean = String(raw || '').trim().replace(/\/+$/, '');
  if (!clean) return '';
  return clean.endsWith('/api/v1') ? clean : `${clean}/api/v1`;
}

const rawEnv = typeof __APP_ENV__ !== 'undefined' ? __APP_ENV__ : {};

export const APP_ENV = {
  SUPABASE_URL: String(rawEnv.SUPABASE_URL || '').trim().replace(/\/+$/, ''),
  SUPABASE_ANON_KEY: String(rawEnv.SUPABASE_ANON_KEY || '').trim(),
  API_BASE_URL: normalizeApiUrl(rawEnv.API_BASE_URL)
};

export function hasSupabaseConfig() {
  return Boolean(APP_ENV.SUPABASE_URL && APP_ENV.SUPABASE_ANON_KEY);
}

export function hasApiConfig() {
  return Boolean(APP_ENV.API_BASE_URL);
}
