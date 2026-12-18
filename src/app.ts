import cors from 'cors';
import express, { Router } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { errorHandler, notFoundHandler } from './middleware/error';
import { apiLimiter } from './middleware/rateLimit';
import { apiResponse } from './middleware/apiResponse';
import { adminRouter } from './modules/admin/admin.routes';
import { authRouter } from './modules/auth/auth.routes';
import { childrenRouter } from './modules/children/children.routes';
import { languagesRouter } from './modules/languages/languages.routes';
import { tipsRouter } from './modules/tips/tips.routes';

const api = Router();
api.use('/auth', authRouter);
api.use('/languages', languagesRouter);
api.use('/children', childrenRouter);
api.use('/tips', tipsRouter);
api.use('/admin', adminRouter);

export const app = express();
app.set('trust proxy', env.TRUST_PROXY);

const origins = env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean);

app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url?.startsWith('/health') ?? false } }));
app.use(helmet());
app.use(cors({ origin: origins.length ? origins : false }));
// Parse JSON before API routers so controller validation receives req.body.
app.use(express.json({ limit: '100kb' }));

// Liveness: point Render's health check here. No database involved.
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Readiness: for you to call by hand when debugging.
app.get('/health/ready', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ready' });
  } catch {
    res.status(503).json({ status: 'unavailable' });
  }
});

app.use('/api/v1', apiResponse, apiLimiter, api);
app.use(notFoundHandler);
app.use(errorHandler);
