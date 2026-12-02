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
    const connections = await store.listConnections(req.user.id);
    res.json({ connections });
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
