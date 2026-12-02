import { Router } from 'express';
import { getStore } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { writeRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(requireAuth);

// POST /api/v1/reports
router.post(
  '/',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const target_type = req.body.target_type || req.body.targetType || 'post';
    const target_id = req.body.target_id || req.body.targetId;
    const { reason, details } = req.body;

    if (!target_id || !reason) {
      return res.status(400).json({ error: 'target_id and reason are required.' });
    }

    const report = await store.createReport({
      reporterId: req.user.id,
      targetType: target_type,
      targetId: target_id,
      reason: reason.trim(),
      details: details?.trim() || ''
    });
    res.status(201).json({ report });
  })
);

export default router;
