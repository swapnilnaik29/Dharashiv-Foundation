import { Router } from 'express';
import { getStore } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { writeRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(requireAuth);

// GET /api/v1/messages/conversations
router.get(
  '/conversations',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const conversations = await store.listConversations(req.user.id);
    res.json({ conversations });
  })
);

// POST /api/v1/messages/conversations
router.post(
  '/conversations',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const { recipientId } = req.body;

    if (!recipientId || recipientId === req.user.id) {
      return res.status(400).json({ error: 'Valid recipientId is required.' });
    }

    const { conversation, created } = await store.findOrCreateConversation({
      userId: req.user.id,
      recipientId
    });
    res.status(created ? 201 : 200).json({ conversation });
  })
);

// GET /api/v1/messages/conversations/:id
router.get(
  '/conversations/:id',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const result = await store.getConversationMessages({
      conversationId: req.params.id,
      userId: req.user.id
    });
    res.json(result);
  })
);

// POST /api/v1/messages/conversations/:id
router.post(
  '/conversations/:id',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const { content } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Message content cannot be empty.' });
    }

    const message = await store.sendMessage({
      conversationId: req.params.id,
      senderId: req.user.id,
      senderName: req.profile?.full_name,
      content: content.trim()
    });
    res.status(201).json({ message });
  })
);

export default router;
