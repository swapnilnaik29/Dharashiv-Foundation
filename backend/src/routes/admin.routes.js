import { Router } from 'express';
import { getStore } from '../db/index.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { writeRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(requireAuth, requireAdmin);

// GET /api/v1/admin/stats
router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const stats = await store.getAdminStats();
    res.json(stats);
  })
);

// GET /api/v1/admin/members
router.get(
  '/members',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const members = await store.listAdminMembers(typeof req.query.q === 'string' ? req.query.q : '');
    res.json({ members });
  })
);

// PATCH /api/v1/admin/members/:id/status
router.patch(
  '/members/:id/status',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const member = await store.updateMemberStatus({
      memberId: req.params.id,
      adminId: req.user.id,
      isActive: Boolean(req.body.is_active)
    });
    res.json({ member });
  })
);

// GET /api/v1/admin/reports
router.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const reports = await store.listAdminReports(req.query.status || 'pending');
    res.json({ reports });
  })
);

// POST /api/v1/admin/reports/:id/resolve
router.post(
  '/reports/:id/resolve',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const report = await store.resolveReport({ reportId: req.params.id, adminId: req.user.id });
    res.json({ report });
  })
);

// POST /api/v1/admin/reports/:id/dismiss
router.post(
  '/reports/:id/dismiss',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const report = await store.dismissReport({ reportId: req.params.id, adminId: req.user.id });
    res.json({ report });
  })
);

// GET /api/v1/admin/categories
router.get(
  '/categories',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const categories = await store.listCategories();
    res.json({ categories });
  })
);

// GET /api/v1/admin/settings
router.get(
  '/settings',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const settings = await store.listSettings();
    res.json({ settings });
  })
);

// PUT /api/v1/admin/settings
router.put(
  '/settings',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const { key, value, description } = req.body;
    if (!key || value === undefined) {
      return res.status(400).json({ error: 'key and value are required.' });
    }
    const setting = await store.upsertSetting({ key, value, description });
    res.json({ setting });
  })
);

export default router;
