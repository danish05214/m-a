import type { NextFunction, Request, Response } from 'express';
import { config } from '../config.js';
import { readSession } from '../services/session.js';
import { getUser } from '../services/userStore.js';
import type { UserRecord } from '../types.js';

declare module 'express-serve-static-core' {
  interface Request {
    user?: UserRecord;
  }
}

/** Rejects the request with 401 unless it carries a valid session for an active user. */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const claims = readSession(req.cookies?.[config.sessionCookie]);
  const user = claims ? getUser(claims.sub) : undefined;
  if (!user || user.status !== 'Active') {
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    return;
  }
  req.user = user;
  next();
}

/** Use after requireAuth. Rejects the request with 403 unless the user is an administrator. */
export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (req.user?.accessLevel !== 'Administrator') {
    res.status(403).json({ error: 'Only administrators can do this.' });
    return;
  }
  next();
}
