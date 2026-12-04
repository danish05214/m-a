import type { CookieOptions, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import type { SessionClaims } from '../types.js';

const ISSUER = 'sot-align';

const cookieOptions = (): CookieOptions => ({
  httpOnly: true, // not readable from JavaScript
  secure: config.isProduction, // HTTPS only in production
  sameSite: 'lax',
  path: '/',
});

export function issueSession(res: Response, username: string): void {
  const maxAgeMs = config.sessionHours * 60 * 60 * 1000;
  const token = jwt.sign({ sub: username } satisfies SessionClaims, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: `${config.sessionHours}h`,
    issuer: ISSUER,
  });
  res.cookie(config.sessionCookie, token, { ...cookieOptions(), maxAge: maxAgeMs });
}

export function clearSession(res: Response): void {
  res.clearCookie(config.sessionCookie, cookieOptions());
}

export function readSession(token: unknown): SessionClaims | null {
  if (typeof token !== 'string' || !token) return null;
  try {
    const claims = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'], issuer: ISSUER });
    return typeof claims === 'object' && typeof claims.sub === 'string' ? { sub: claims.sub } : null;
  } catch {
    return null; // expired, tampered or malformed
  }
}
