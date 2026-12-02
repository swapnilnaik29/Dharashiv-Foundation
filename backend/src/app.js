import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import { env } from './config/env.js';
import { ensureLocalBucketDirs } from './storage/storageService.js';
import { getSqliteDb } from './db/sqlite.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

import healthRoutes from './routes/health.routes.js';
import authRoutes from './routes/auth.routes.js';
import profilesRoutes from './routes/profiles.routes.js';
import postsRoutes from './routes/posts.routes.js';
import connectionsRoutes from './routes/connections.routes.js';
import messagesRoutes from './routes/messages.routes.js';
import jobsRoutes from './routes/jobs.routes.js';
import applicationsRoutes from './routes/applications.routes.js';
import eventsRoutes from './routes/events.routes.js';
import announcementsRoutes from './routes/announcements.routes.js';
import notificationsRoutes from './routes/notifications.routes.js';
import reportsRoutes from './routes/reports.routes.js';
import adminRoutes from './routes/admin.routes.js';
import categoriesRoutes from './routes/categories.routes.js';
import storageRoutes from './routes/storage.routes.js';

export function createApp() {
  if (env.dbMode === 'sqlite') {
    getSqliteDb();
  }
  if (env.storageMode === 'local') {
    ensureLocalBucketDirs();
  }

  const app = express();

  // Required when running behind AWS ELB / ALB or Render reverse proxy
  app.set('trust proxy', 1);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(compression());
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, '');
        const isLocalOrigin =
          normalized.startsWith('http://localhost:') ||
          normalized.startsWith('http://127.0.0.1:');

        if (
          env.allowedOrigins.includes('*') ||
          env.allowedOrigins.includes(normalized) ||
          (env.nodeEnv !== 'production' && isLocalOrigin)
        ) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization']
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Serve public local bucket folders (post-media, avatars, attachments) when STORAGE_MODE=local
  // Note: 'resumes' is intentionally NOT served publicly; it requires a signed URL via /api/v1/storage/download-url
  if (env.storageMode === 'local') {
    for (const publicBucket of [
      env.storageBuckets.POST_MEDIA,
      env.storageBuckets.AVATARS,
      env.storageBuckets.ATTACHMENTS
    ]) {
      app.use(
        `/uploads/${publicBucket}`,
        express.static(path.join(env.localBucketDir, publicBucket))
      );
    }
  }

  // Health checks (unthrottled for AWS Elastic Beanstalk / Render load balancers)
  app.use('/', healthRoutes);
  app.use('/api', healthRoutes);

  app.use('/api/v1', apiRateLimiter);

  // API v1 Routes
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/profiles', profilesRoutes);
  app.use('/api/v1/posts', postsRoutes);
  app.use('/api/v1/connections', connectionsRoutes);
  app.use('/api/v1/messages', messagesRoutes);
  app.use('/api/v1/jobs', jobsRoutes);
  app.use('/api/v1/applications', applicationsRoutes);
  app.use('/api/v1/events', eventsRoutes);
  app.use('/api/v1/announcements', announcementsRoutes);
  app.use('/api/v1/notifications', notificationsRoutes);
  app.use('/api/v1/reports', reportsRoutes);
  app.use('/api/v1/categories', categoriesRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/storage', storageRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
