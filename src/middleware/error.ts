import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors';
import { Prisma } from '../lib/prisma';

const send = (res: Parameters<ErrorRequestHandler>[2], status: number, code: string, message: string, details?: unknown) =>
  res.status(status).json({ statusCode: status, error: { code, message, ...(details ? { details } : {}) } });

export const notFoundHandler: RequestHandler = (_req, res) => {
  send(res, 404, 'NOT_FOUND', 'That page does not exist.');
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
    return send(res, 400, 'VALIDATION_ERROR', 'Please check the details you entered.', details);
  }
  if (err instanceof AppError) return send(res, err.status, err.code, err.message);

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return send(res, 409, 'CONFLICT', 'That already exists.');
    if (err.code === 'P2003') return send(res, 400, 'BAD_REFERENCE', 'One of the items you referred to does not exist.');
    if (err.code === 'P2025') return send(res, 404, 'NOT_FOUND', 'That item could not be found.');
  }
  // Errors raised by Express itself, such as malformed JSON, carry a client status.
  if (typeof err?.status === 'number' && err.status >= 400 && err.status < 500) {
    return send(res, err.status, 'BAD_REQUEST', 'The request could not be understood.');
  }

  req.log.error({ err }, 'Unhandled error');
  send(res, 500, 'INTERNAL_ERROR', 'Something went wrong on our side. Please try again.');
};
