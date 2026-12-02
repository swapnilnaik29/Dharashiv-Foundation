import { Router } from 'express';
import { getStore } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { writeRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(requireAuth);

// GET /api/v1/applications/mine
router.get(
  '/mine',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const applications = await store.listMyApplications(req.user.id);
    res.json({ applications });
  })
);

// GET /api/v1/applications/received
router.get(
  '/received',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const applications = await store.listReceivedApplications({
      posterId: req.user.id,
      jobId: req.query.jobId || null
    });
    res.json({ applications });
  })
);

// PATCH /api/v1/applications/:id/status
router.patch(
  '/:id/status',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const { status } = req.body;
    const validStatuses = ['submitted', 'under_review', 'shortlisted', 'rejected', 'accepted'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid application status.' });
    }

    const application = await store.updateApplicationStatus({
      applicationId: req.params.id,
      userId: req.user.id,
      isAdmin: req.profile?.role === 'admin',
      status
    });
    res.json({ application });
  })
);

export default router;
