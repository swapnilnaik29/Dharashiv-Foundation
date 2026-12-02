import { Router } from 'express';
import { getStore } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { writeRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(requireAuth);

// GET /api/v1/posts
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const { category, limit = '50' } = req.query;
    const posts = await store.listPosts({
      category,
      limit: Math.min(parseInt(limit, 10) || 50, 100),
      currentUserId: req.user.id
    });
    res.json({ posts });
  })
);

// POST /api/v1/posts
router.post(
  '/',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const { content, category = 'General', mediaUrl, storagePath } = req.body;

    if ((!content || !content.trim()) && !mediaUrl) {
      return res.status(400).json({ error: 'Post content or media is required.' });
    }

    const post = await store.createPost({
      authorId: req.user.id,
      content: (content || '').trim(),
      category,
      mediaUrl,
      storagePath
    });

    if (post && content) {
      await store
        .notifyMentionedUsers?.({
          actorId: req.user.id,
          actorName: req.profile?.full_name,
          content: content.trim(),
          contextLabel: 'post'
        })
        .catch(() => {});
    }

    res.status(201).json({ post });
  })
);

// DELETE /api/v1/posts/:id
router.delete(
  '/:id',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    await store.deletePost({
      postId: req.params.id,
      userId: req.user.id,
      isAdmin: req.profile?.role === 'admin'
    });
    res.json({ success: true });
  })
);

// POST /api/v1/posts/:id/like
router.post(
  '/:id/like',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const result = await store.toggleLike({ postId: req.params.id, userId: req.user.id });
    res.json(result);
  })
);

// GET /api/v1/posts/:id/comments
router.get(
  '/:id/comments',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const comments = await store.listComments(req.params.id);
    res.json({ comments });
  })
);

// POST /api/v1/posts/:id/comments
router.post(
  '/:id/comments',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const { content } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Comment content cannot be empty.' });
    }
    const result = await store.addComment({
      postId: req.params.id,
      authorId: req.user.id,
      content: content.trim()
    });

    await store
      .notifyMentionedUsers?.({
        actorId: req.user.id,
        actorName: req.profile?.full_name,
        content: content.trim(),
        contextLabel: 'comment'
      })
      .catch(() => {});

    res.status(201).json(result);
  })
);

export default router;
