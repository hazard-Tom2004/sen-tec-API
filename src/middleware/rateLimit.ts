import { rateLimit, type Options } from 'express-rate-limit';
import { isTest } from '../config/env';

const base: Partial<Options> = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => isTest && process.env.TEST_RATE_LIMIT !== 'true',
  handler: (req, res) => {
    const resetTime = (req as typeof req & { rateLimit?: { resetTime?: Date } }).rateLimit?.resetTime;
    const retryAfter = resetTime
      ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
      : 1;
    res.setHeader('Retry-After', String(retryAfter));
    res.status(429).json({ statusCode: 429, error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please wait a few minutes and try again.' } });
  },
};

export const apiLimiter = rateLimit({ ...base, windowMs: 60_000, limit: 200 });
export const loginLimiter = rateLimit({ ...base, windowMs: 15 * 60_000, limit: 20 });
export const accountLimiter = rateLimit({ ...base, windowMs: 60 * 60_000, limit: 10 });
