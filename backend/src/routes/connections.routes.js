import { Router } from 'express';
import { getStore } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { writeRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(requireAuth);

// GET /api/v1/connections
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const connections = await store.listConnections(req.user.id, req.profile?.role === 'admin');
    res.json({ connections });
  })
);

// GET /api/v1/connections/blocked
router.get(
  '/blocked',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const blocked = await store.listBlockedUsers(req.user.id);
    res.json({ blocked });
  })
);

// POST /api/v1/connections/block
router.post(
  '/block',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const { targetUserId } = req.body;
    if (!targetUserId || targetUserId === req.user.id) {
      return res.status(400).json({ error: 'Invalid target user ID.' });
    }
    const connection = await store.blockUser({ blockerId: req.user.id, targetUserId });
    res.status(200).json({ connection });
  })
);

// DELETE /api/v1/connections/block/:targetUserId
router.delete(
  '/block/:targetUserId',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    await store.unblockUser({ blockerId: req.user.id, targetUserId: req.params.targetUserId });
    res.json({ success: true });
  })
);

// POST /api/v1/connections
router.post(
  '/',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const { recipientId } = req.body;

    if (!recipientId || recipientId === req.user.id) {
      return res.status(400).json({ error: 'Invalid recipient user ID.' });
    }

    const connection = await store.createConnection({
      requesterId: req.user.id,
      recipientId,
      senderName: req.profile?.full_name
    });
    res.status(201).json({ connection });
  })
);

// PATCH /api/v1/connections/:id
router.patch(
  '/:id',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const { status } = req.body;
    if (!['accepted', 'rejected', 'blocked'].includes(status)) {
      return res.status(400).json({ error: 'Invalid connection status.' });
    }

    const connection = await store.updateConnection({
      connId: req.params.id,
      userId: req.user.id,
      status,
      actorName: req.profile?.full_name
    });
    res.json({ connection });
  })
);

// DELETE /api/v1/connections/:id
router.delete(
  '/:id',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    await store.deleteConnection({ connId: req.params.id, userId: req.user.id });
    res.json({ success: true });
  })
);

export default router;
