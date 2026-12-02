import { Router } from 'express';
import { getStore } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { writeRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(requireAuth);

const ALLOWED_PROFILE_TYPES = new Set(['student', 'professional', 'business_owner', 'general']);

// GET /api/v1/profiles/me
router.get(
  '/me',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const profile = req.profile || (await store.ensureProfile(req.user));
    res.json({ profile: { ...profile, is_contact_visible: true } });
  })
);

// PUT /api/v1/profiles/me
router.put(
  '/me',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);

    const allowedFields = [
      'full_name',
      'username',
      'phone_number',
      'avatar_url',
      'banner_url',
      'native_village',
      'taluka',
      'district',
      'current_city',
      'profile_type',
      'profession',
      'company_name',
      'business_category',
      'business_type',
      'business_description',
      'services_offered',
      'profile_details',
      'networking_interests',
      'website_url',
      'linkedin_url',
      'is_profile_completed'
    ];

    const updates = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    if (updates.profile_type !== undefined) {
      if (!ALLOWED_PROFILE_TYPES.has(updates.profile_type)) {
        return res.status(400).json({
          error: 'Invalid profile type. Allowed values: student, professional, business_owner, general.'
        });
      }
    }

    if (updates.phone_number !== undefined && updates.phone_number !== null) {
      updates.phone_number = String(updates.phone_number).trim();
    }

    if (updates.username !== undefined) {
      const cleanUsername = String(updates.username || '').trim().toLowerCase().replace(/^@/, '');
      if (!cleanUsername) {
        updates.username = null; // store will generate a random unique handle
      } else if (!/^[a-z0-9_]{3,30}$/.test(cleanUsername)) {
        return res.status(400).json({
          error: 'Username must be 3–30 characters using lowercase letters, numbers, or underscores.'
        });
      } else {
        updates.username = cleanUsername;
      }
    }

    const profile = await store.upsertOwnProfile(req.user, updates, req.profile);
    res.json({ profile: { ...profile, is_contact_visible: true } });
  })
);

// GET /api/v1/profiles
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const { q, taluka, category, profession, profileType, excludeSelf, limit = '100' } = req.query;

    const profiles = await store.listProfiles({
      q: typeof q === 'string' ? q : '',
      taluka,
      category,
      profession,
      profileType: typeof profileType === 'string' && ALLOWED_PROFILE_TYPES.has(profileType) ? profileType : '',
      excludeUserId: excludeSelf === 'true' ? req.user.id : null,
      viewerId: req.user.id,
      isAdmin: req.profile?.role === 'admin',
      limit: Math.min(parseInt(limit, 10) || 100, 200)
    });

    res.json({ profiles });
  })
);

// GET /api/v1/profiles/:id
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const result = await store.getProfileForViewer({
      targetId: req.params.id,
      viewerId: req.user.id,
      isAdmin: req.profile?.role === 'admin'
    });
    if (!result || !result.profile) {
      return res.status(404).json({ error: 'Profile not found.' });
    }
    res.json(result);
  })
);

export default router;
