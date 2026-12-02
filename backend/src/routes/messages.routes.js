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
    const { content = '', attachmentUrl = null, attachmentType = null, attachmentName = null } = req.body;
    const trimmed = String(content || '').trim();
    if (!trimmed && !attachmentUrl) {
      return res.status(400).json({ error: 'Message content or attachment is required.' });
    }
    if (attachmentType && !['image', 'pdf'].includes(attachmentType)) {
      return res.status(400).json({ error: 'Invalid attachment type.' });
    }

    const message = await store.sendMessage({
      conversationId: req.params.id,
      senderId: req.user.id,
      senderName: req.profile?.full_name,
      content: trimmed,
      attachmentUrl,
      attachmentType,
      attachmentName
    });
    res.status(201).json({ message });
  })
);

// DELETE /api/v1/messages/conversations/:id
router.delete(
  '/conversations/:id',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    await store.deleteConversation({
      conversationId: req.params.id,
      userId: req.user.id
    });
    res.json({ success: true });
  })
);

// DELETE /api/v1/messages/:messageId
router.delete(
  '/:messageId',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    await store.deleteMessage({
      messageId: req.params.messageId,
      userId: req.user.id
    });
    res.json({ success: true });
  })
);

export default router;
