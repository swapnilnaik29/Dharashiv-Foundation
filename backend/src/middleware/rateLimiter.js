import rateLimit from 'express-rate-limit';

// General API rate limiter (scalable protection behind AWS ELB / Render proxy)
export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again shortly.' }
});

// Stricter rate limiter for write/upload/mutation endpoints
export const writeRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Rate limit exceeded for write operations. Please slow down.' }
});
