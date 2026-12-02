import { Router } from 'express';
import { getStore } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

router.use(requireAuth);

// GET /api/v1/notifications
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const result = await store.listNotifications(req.user.id);
    res.json(result);
  })
);

// PATCH /api/v1/notifications/read-all
router.patch(
  '/read-all',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    await store.markAllNotificationsRead(req.user.id);
    res.json({ success: true });
  })
);

// PATCH /api/v1/notifications/:id/read
router.patch(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    await store.markNotificationRead({ id: req.params.id, userId: req.user.id });
    res.json({ success: true });
  })
);

export default router;
