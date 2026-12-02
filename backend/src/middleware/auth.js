import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { supabaseAuth } from '../config/supabase.js';
import { getStore } from '../db/index.js';

export function signLocalToken(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', env.localAuthSecret).update(data).digest('base64url');
  return `local.${data}.${sig}`;
}

export function verifyLocalToken(token) {
  if (!token || !token.startsWith('local.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, data, sig] = parts;
  const expected = crypto.createHmac('sha256', env.localAuthSecret).update(data).digest('base64url');
  try {
    if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return null;
    const decoded = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (decoded.exp && Date.now() > decoded.exp) return null;
    return decoded;
  } catch {
    return null;
  }
}

/**
 * Verifies either a local SQLite dev token (when DB_MODE=sqlite) or a Supabase JWT.
 */
export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return res.status(401).json({ error: 'Missing or invalid Authorization header.' });
    }

    const token = match[1].trim();
    req.accessToken = token;
    const store = getStore(req);

    if (env.dbMode === 'sqlite') {
      const payload = verifyLocalToken(token);
      if (!payload?.sub) {
        return res.status(401).json({ error: 'Invalid or expired local testing token.' });
      }
      const profile = await store.getProfileById(payload.sub);
      if (!profile) {
        return res.status(401).json({ error: 'Local user profile not found.' });
      }
      if (profile.is_active === false) {
        return res.status(403).json({ error: 'Your account has been deactivated by an administrator.' });
      }
      req.user = { id: profile.id, email: profile.email, user_metadata: { full_name: profile.full_name } };
      req.profile = profile;
      return next();
    }

    const { data, error } = await supabaseAuth.auth.getUser(token);
    if (error || !data?.user) {
      return res.status(401).json({ error: 'Invalid or expired authentication token.' });
    }

    req.user = data.user;
    const profile = await store.getProfileById(data.user.id);
    if (profile && profile.is_active === false) {
      return res.status(403).json({ error: 'Your account has been deactivated by an administrator.' });
    }

    req.profile = profile || null;
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Requires authenticated user with role === 'admin'.
 */
export function requireAdmin(req, res, next) {
  if (!req.profile || req.profile.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: Administrator privileges required.' });
  }
  next();
}
