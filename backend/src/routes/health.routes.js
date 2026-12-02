import { Router } from 'express';
import { env } from '../config/env.js';
import { supabaseAuth, supabaseAdmin } from '../config/supabase.js';
import { getSqliteDb } from '../db/sqlite.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json({
    service: 'Dharashiv Foundation API',
    status: 'ok',
    version: '1.0.0',
    dbMode: env.dbMode,
    storageMode: env.storageMode,
    timestamp: new Date().toISOString()
  });
});

router.get('/health', async (_req, res) => {
  let dbStatus = 'connected';
  if (env.dbMode === 'sqlite') {
    try {
      const db = getSqliteDb();
      db.prepare('SELECT 1').get();
      dbStatus = 'sqlite-connected';
    } catch (err) {
      dbStatus = `sqlite-error (${err.message})`;
    }
  } else {
    try {
      const client = supabaseAdmin || supabaseAuth;
      const { error } = await client.from('categories').select('id').limit(1);
      if (error) dbStatus = `degraded (${error.message})`;
    } catch (err) {
      dbStatus = `error (${err.message})`;
    }
  }

  res.status(200).json({
    status: 'healthy',
    uptime: process.uptime(),
    dbMode: env.dbMode,
    storageMode: env.storageMode,
    database: dbStatus,
    adminClientConfigured: Boolean(supabaseAdmin),
    timestamp: new Date().toISOString()
  });
});

export default router;
