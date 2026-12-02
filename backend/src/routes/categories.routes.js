import { Router } from 'express';
import { getStore } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

router.use(requireAuth);

// GET /api/v1/categories
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const categories = await store.listCategories();
    res.json({ categories });
  })
);

export default router;
