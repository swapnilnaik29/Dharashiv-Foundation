import { Router } from 'express';
import { getStore } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { writeRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(requireAuth);

// GET /api/v1/profiles/me
router.get(
  '/me',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const profile = req.profile || (await store.ensureProfile(req.user));
    res.json({ profile });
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
      'avatar_url',
      'native_village',
      'taluka',
      'district',
      'current_city',
      'profession',
      'company_name',
      'business_category',
      'business_type',
      'business_description',
      'services_offered',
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

    const profile = await store.upsertOwnProfile(req.user, updates, req.profile);
    res.json({ profile });
  })
);

// GET /api/v1/profiles
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const { q, taluka, category, profession, excludeSelf, limit = '50' } = req.query;

    const profiles = await store.listProfiles({
      q: typeof q === 'string' ? q : '',
      taluka,
      category,
      profession,
      excludeUserId: excludeSelf === 'true' ? req.user.id : null,
      limit: Math.min(parseInt(limit, 10) || 50, 200)
    });

    res.json({ profiles });
  })
);

// GET /api/v1/profiles/:id
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const profile = await store.getProfileById(req.params.id);
    if (!profile) return res.status(404).json({ error: 'Profile not found.' });
    res.json({ profile });
  })
);

export default router;
