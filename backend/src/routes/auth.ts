import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { config } from '../config.js';
import { SSO_DEMO_USERNAME } from '../data/demoUsers.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { clearSession, issueSession } from '../services/session.js';
import { authenticate, getUser, recordLogin, toProfile } from '../services/userStore.js';

export const authRouter = Router();

/** Slows down password guessing: 10 failed attempts per IP per 15 minutes. */
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please wait a few minutes and try again.' },
});

const DISABLED_MESSAGE = 'This account has been disabled. Contact an administrator.';

authRouter.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const { username, password } = (req.body ?? {}) as { username?: unknown; password?: unknown };
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      res.status(400).json({ error: 'Enter your user name and password.' });
      return;
    }
    if (username.length > 254 || password.length > 256) {
      res.status(400).json({ error: 'User name or password is too long.' });
      return;
    }

    const result = await authenticate(username, password);
    if (!result.ok) {
      res.status(401).json({ error: result.reason === 'disabled' ? DISABLED_MESSAGE : 'Incorrect user name or password.' });
      return;
    }

    const previousLogin = await recordLogin(result.user);
    issueSession(res, result.user.username);
    console.log(`[auth] sign-in ${result.user.username} from ${req.ip}`);
    res.json({ user: toProfile(result.user, previousLogin) });
  } catch (err) {
    next(err);
  }
});

/**
 * "Continue with SSO". No identity provider is connected yet, so in demo mode this signs in
 * the Administrator account directly. Outside demo mode it is switched off (501).
 * Replace with a real SSO flow (SAML / OpenID Connect) before production.
 */
authRouter.post('/sso', loginLimiter, async (req, res, next) => {
  try {
    const user = config.demoUsersEnabled ? getUser(SSO_DEMO_USERNAME) : undefined;
    if (!user) {
      res.status(501).json({ error: 'Single sign-on isn’t configured for this workspace yet.' });
      return;
    }
    if (user.status !== 'Active') {
      res.status(403).json({ error: DISABLED_MESSAGE });
      return;
    }
    const previousLogin = await recordLogin(user);
    issueSession(res, user.username);
    console.log(`[auth] SSO (demo) sign-in ${user.username} from ${req.ip}`);
    res.json({ user: toProfile(user, previousLogin) });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: toProfile(req.user!) });
});

authRouter.post('/logout', (_req, res) => {
  clearSession(res);
  res.status(204).end();
});
