import fs from 'node:fs';
import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { getDbClient, supabaseAdmin } from '../config/supabase.js';
import { getStore } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { writeRateLimiter } from '../middleware/rateLimiter.js';
import {
  uploadObject,
  createSignedDownloadUrl,
  verifyLocalDownloadSignature,
  resolveSafeBucketPath
} from '../storage/storageService.js';

const router = Router();

const ALLOWED_UPLOADS = {
  avatar: {
    bucket: env.storageBuckets.AVATARS,
    mimes: ['image/jpeg', 'image/png', 'image/webp'],
    maxSize: 5 * 1024 * 1024
  },
  banner: {
    bucket: env.storageBuckets.AVATARS,
    mimes: ['image/jpeg', 'image/png', 'image/webp'],
    maxSize: 10 * 1024 * 1024
  },
  post_media: {
    bucket: env.storageBuckets.POST_MEDIA,
    mimes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
    maxSize: 10 * 1024 * 1024
  },
  resume: {
    bucket: env.storageBuckets.RESUMES,
    mimes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ],
    maxSize: 15 * 1024 * 1024
  },
  announcement_attachment: {
    bucket: env.storageBuckets.ATTACHMENTS,
    mimes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif'],
    maxSize: 15 * 1024 * 1024
  },
  chat_attachment: {
    bucket: env.storageBuckets.ATTACHMENTS,
    mimes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'],
    maxSize: 15 * 1024 * 1024
  }
};

function resolveEffectiveMime(file, uploadType) {
  const mime = (file.mimetype || '').toLowerCase();
  if (mime && mime !== 'application/octet-stream') return mime;
  const ext = (file.originalname || '').split('.').pop()?.toLowerCase();
  const extMap = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif'
  };
  return extMap[ext] || mime || (uploadType === 'resume' ? 'application/pdf' : '');
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }
});

function getBaseUrl(req) {
  return `${req.protocol}://${req.get('host')}`;
}

// GET /api/v1/storage/local-download — serves signed private files from local_buckets when STORAGE_MODE=local
router.get(
  '/local-download',
  asyncHandler(async (req, res) => {
    if (env.storageMode !== 'local') {
      return res.status(404).json({ error: 'Local storage download is disabled.' });
    }

    const { bucket, path: storagePath, filename, inline = '1', expires, sig } = req.query;
    if (!bucket || !storagePath || !sig) {
      return res.status(400).json({ error: 'Missing download signature parameters.' });
    }

    const valid = verifyLocalDownloadSignature({
      bucket: String(bucket),
      storagePath: String(storagePath),
      filename: String(filename || 'resume.pdf'),
      expires: String(expires),
      sig: String(sig)
    });

    if (!valid) {
      return res.status(403).json({ error: 'Invalid or expired download link.' });
    }

    const fullPath = resolveSafeBucketPath(String(bucket), String(storagePath));
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'File not found.' });
    }

    if (String(inline) === '1') {
      res.setHeader('Content-Disposition', `inline; filename="${String(filename || 'resume.pdf').replace(/"/g, '')}"`);
      return res.sendFile(fullPath);
    }
    res.download(fullPath, String(filename || 'resume.pdf'));
  })
);

router.use(requireAuth);

// POST /api/v1/storage/upload
router.post(
  '/upload',
  writeRateLimiter,
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const file = req.file;
    const uploadType = req.body.uploadType || 'post_media';
    const config = ALLOWED_UPLOADS[uploadType];

    if (!config) {
      return res.status(400).json({ error: `Invalid uploadType: ${uploadType}` });
    }
    if (!file) {
      return res.status(400).json({ error: 'No file provided.' });
    }
    const effectiveMime = resolveEffectiveMime(file, uploadType);
    if (!config.mimes.includes(effectiveMime)) {
      return res.status(400).json({
        error: `Content-Type '${effectiveMime || file.mimetype}' is not permitted for ${uploadType}.`
      });
    }
    if (file.size > config.maxSize) {
      return res.status(400).json({
        error: `File size exceeds limit of ${Math.round(config.maxSize / (1024 * 1024))}MB.`
      });
    }

    const cleanName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${req.user.id}/${Date.now()}_${crypto.randomUUID().slice(0, 8)}_${cleanName}`;

    const result = await uploadObject({
      bucket: config.bucket,
      storagePath,
      buffer: file.buffer,
      contentType: effectiveMime,
      baseUrl: getBaseUrl(req),
      dbClient: env.storageMode === 'supabase' ? getDbClient(req) : null
    });

    res.status(201).json({
      success: true,
      fileUrl: result.fileUrl,
      storagePath: result.storagePath,
      objectKey: result.storagePath,
      filename: file.originalname
    });
  })
);

// POST /api/v1/storage/download-url
router.post(
  '/download-url',
  asyncHandler(async (req, res) => {
    const { applicationId, storagePath, filename, inline = true } = req.body;
    if (!storagePath) {
      return res.status(400).json({ error: 'Missing storagePath parameter.' });
    }

    const store = getStore(req);
    const isAuthorized = await store.canDownloadResume({
      applicationId,
      storagePath,
      userId: req.user.id,
      isAdmin: req.profile?.role === 'admin'
    });

    if (!isAuthorized) {
      return res.status(403).json({ error: 'Forbidden: You are not authorized to access this file.' });
    }

    const downloadUrl = await createSignedDownloadUrl({
      bucket: env.storageBuckets.RESUMES,
      storagePath,
      filename,
      inline: Boolean(inline),
      baseUrl: getBaseUrl(req),
      dbClient: env.storageMode === 'supabase' ? (supabaseAdmin || getDbClient(req)) : null
    });

    res.json({
      success: true,
      downloadUrl
    });
  })
);

export default router;
