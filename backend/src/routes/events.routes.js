import { Router } from 'express';
import { getStore } from '../db/index.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { writeRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(requireAuth);

// GET /api/v1/events
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const { limit = '50' } = req.query;
    const events = await store.listEvents({
      limit: Math.min(parseInt(limit, 10) || 50, 100),
      currentUserId: req.user.id
    });
    res.json({ events });
  })
);

// POST /api/v1/events (admin only)
router.post(
  '/',
  requireAdmin,
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const { title, description, event_date, venue, taluka, category, capacity, event_cost } = req.body;

    if (!title || !description || !event_date || !venue || !taluka || !category) {
      return res.status(400).json({ error: 'Missing required event details.' });
    }

    const parsedCapacity = parseInt(capacity, 10);
    const event = await store.createEvent({
      organizerId: req.user.id,
      eventData: {
        title: title.trim(),
        description: description.trim(),
        event_date,
        venue: venue.trim(),
        taluka,
        category,
        capacity: Number.isFinite(parsedCapacity) && parsedCapacity > 0 ? parsedCapacity : 100,
        event_cost: event_cost ? String(event_cost).trim() : 'Free'
      }
    });
    res.status(201).json({ event });
  })
);

// POST /api/v1/events/:id/register
router.post(
  '/:id/register',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const result = await store.registerForEvent({ eventId: req.params.id, userId: req.user.id });
    res.status(result.alreadyRegistered ? 200 : 201).json(result);
  })
);

// GET /api/v1/events/:id/registrations (admin only)
router.get(
  '/:id/registrations',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const result = await store.listEventRegistrations(req.params.id);
    res.json(result);
  })
);

// DELETE /api/v1/events/:id
router.delete(
  '/:id',
  requireAdmin,
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    await store.deleteEvent(req.params.id);
    res.json({ success: true });
  })
);

export default router;
