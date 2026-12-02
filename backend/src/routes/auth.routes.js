import { Router } from 'express';
import { env } from '../config/env.js';
import { sqliteStore } from '../db/sqliteStore.js';
import { signLocalToken } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

// GET /api/v1/auth/mode — lets frontend know whether backend is running in local SQLite mode or Supabase mode
router.get('/mode', (_req, res) => {
  res.json({
    dbMode: env.dbMode,
    storageMode: env.storageMode,
    localAuthEnabled: env.dbMode === 'sqlite'
  });
});

// GET /api/v1/auth/local-users — lists users in local SQLite DB for quick multi-user local testing
router.get(
  '/local-users',
  asyncHandler(async (_req, res) => {
    if (env.dbMode !== 'sqlite') {
      return res.status(403).json({ error: 'Local testing endpoints are disabled in Supabase mode.' });
    }
    const users = await sqliteStore.listLocalUsers();
    res.json({ users });
  })
);

// POST /api/v1/auth/local-login — signs in or registers a user in local SQLite DB
router.post(
  '/local-login',
  asyncHandler(async (req, res) => {
    if (env.dbMode !== 'sqlite') {
      return res.status(403).json({ error: 'Local testing login is only available when DB_MODE=sqlite.' });
    }

    const { email, full_name, role } = req.body || {};
    if (!email || !String(email).includes('@')) {
      return res.status(400).json({ error: 'A valid email address is required.' });
    }

    const profile = await sqliteStore.ensureLocalUser({
      email: String(email).trim().toLowerCase(),
      full_name: full_name ? String(full_name).trim() : '',
      role: role === 'admin' ? 'admin' : 'member'
    });

    const token = signLocalToken({
      sub: profile.id,
      email: profile.email,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000
    });

    res.json({ token, profile });
  })
);

export default router;
