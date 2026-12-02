import { env } from '../config/env.js';
import { sqliteStore } from './sqliteStore.js';
import { createSupabaseStore } from './supabaseStore.js';

export function getStore(req) {
  if (env.dbMode === 'sqlite') {
    return sqliteStore;
  }
  return createSupabaseStore(req);
}
