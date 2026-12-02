import { Router } from 'express';
import { getStore } from '../db/index.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { writeRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(requireAuth);

// GET /api/v1/announcements
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const { includeAll, limit = '50' } = req.query;
    const announcements = await store.listAnnouncements({
      includeAll: includeAll === 'true',
      isAdmin: req.profile?.role === 'admin',
      userId: req.user.id,
      limit: Math.min(parseInt(limit, 10) || 50, 100)
    });
    res.json({ announcements });
  })
);

// POST /api/v1/announcements
router.post(
  '/',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const { title, content, priority = 'normal', media_url = null } = req.body;
    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required.' });
    }

    const announcement = await store.createAnnouncement({
      authorId: req.user.id,
      isAdmin: req.profile?.role === 'admin',
      title: title.trim(),
      content: content.trim(),
      priority,
      mediaUrl: media_url ? String(media_url).trim() : null
    });
    res.status(201).json({ announcement });
  })
);

// PATCH /api/v1/announcements/:id/approve
router.patch(
  '/:id/approve',
  requireAdmin,
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const announcement = await store.approveAnnouncement(req.params.id);
    res.json({ announcement });
  })
);

// DELETE /api/v1/announcements/:id
router.delete(
  '/:id',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    await store.deleteAnnouncement({
      id: req.params.id,
      userId: req.user.id,
      isAdmin: req.profile?.role === 'admin'
    });
    res.json({ success: true });
  })
);

export default router;
