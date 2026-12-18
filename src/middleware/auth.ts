import type { Request, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { forbidden, unauthorized } from '../lib/errors';
import { prisma } from '../lib/prisma';
import type { Role } from '../generated/prisma/client';

export interface AuthUser {
  id: string;
  role: Role;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
  }
}

export const signAccessToken = (user: AuthUser) =>
  jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, {
    subject: user.id,
    algorithm: 'HS256',
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
  });

export const requireAuth: RequestHandler = (req, _res, next) => {
  const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
  if (scheme !== 'Bearer' || !token) throw unauthorized();

  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || !payload.sub) throw new Error('malformed token');
    req.user = { id: payload.sub, role: payload.role as Role };
    next();
  } catch {
    throw unauthorized('Your session has expired. Please sign in again.');
  }
};

export const currentUser = (req: Request): AuthUser => {
  if (!req.user) throw unauthorized();
  return req.user;
};

/**
 * Restricts a route to the given roles. The JWT claim is enough for low-risk routes;
 * pass `recheck` to confirm the role against the database for sensitive actions,
 * so a demoted or deleted user loses access immediately instead of when the token expires.
 */
export const requireRole =
  (roles: Role[], { recheck = false } = {}): RequestHandler =>
  async (req, _res, next) => {
    const user = currentUser(req);
    let role = user.role;

    if (recheck) {
      const row = await prisma.user.findUnique({ where: { id: user.id }, select: { role: true } });
      if (!row) throw unauthorized();
      role = row.role;
    }
    if (!roles.includes(role)) throw forbidden();
    next();
  };
