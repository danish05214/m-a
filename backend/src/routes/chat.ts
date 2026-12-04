import express, { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { askAava } from '../assistant/aava.js';
import { askClaude } from '../assistant/claude.js';
import { parseReply } from '../assistant/context.js';
import type { ChatModule, ChatProvider, ChatRequest } from '../assistant/types.js';
import { config } from '../config.js';
import { ALL_MODULES } from '../data/demoUsers.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { toProfile } from '../services/userStore.js';
import type { ModuleKey } from '../types.js';
import { getChanges, getRows } from '../workstreams/store.js';

/** Assistant API. Signed-in users only; answers only from the workstreams the user can open. */
export const chatRouter = Router();

// The browser sends messages and column lists only; rows come from the server's store.
chatRouter.use(express.json({ limit: '300kb' }));
chatRouter.use(requireAuth);

const limiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20, // messages per minute per user
  keyGenerator: (req) => req.user?.username ?? 'anon',
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'You’re sending messages quickly. Please wait a moment and try again.' },
});

class BadRequest extends Error {}
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Validates the body and drops any workstream the user isn't allowed to see. */
function parse(body: unknown, allowed: ModuleKey[]): ChatRequest {
  const b = (body ?? {}) as Record<string, unknown>;
  if (!Array.isArray(b.messages) || !b.messages.length || b.messages.length > 30) throw new BadRequest('Send at least one message.');
  const messages = b.messages.map((m) => {
    const x = (m ?? {}) as Record<string, unknown>;
    if (x.role !== 'user' && x.role !== 'assistant') throw new BadRequest('Invalid message.');
    const content = str(x.content, 2000).trim();
    if (!content) throw new BadRequest('Messages can’t be empty.');
    return { role: x.role, content } as const;
  });
  if (messages.at(-1)!.role !== 'user') throw new BadRequest('The last message must be from you.');

  const page = (b.page ?? {}) as Record<string, unknown>;
  const modules: ChatModule[] = (Array.isArray(b.modules) ? b.modules : [])
    .filter((m): m is Record<string, unknown> => !!m && typeof m === 'object')
    .filter((m) => ALL_MODULES.includes(m.key as ModuleKey) && allowed.includes(m.key as ModuleKey))
    .slice(0, 4)
    .map((m) => {
      const columns = (Array.isArray(m.columns) ? m.columns : []).slice(0, 60).map((c: { key?: unknown; label?: unknown }) => ({ key: str(c?.key, 60), label: str(c?.label, 80) })).filter((c) => c.key);
      const keys = new Set(columns.map((c) => c.key));
      const strings = (v: unknown) => (Array.isArray(v) ? v.map((x) => str(x, 60)).filter((x) => keys.has(x)) : []);
      // Rows come from the server's own data, never from the browser.
      const rows = getRows(m.key as ModuleKey).map((r) => {
        const row: Record<string, string> = {};
        for (const k of keys) row[k] = (r[k] ?? '').slice(0, 500);
        return row;
      });
      return {
        key: m.key as ModuleKey,
        title: str(m.title, 40),
        idKey: str(m.idKey, 60),
        nameKey: str(m.nameKey, 60),
        columns,
        tracked: strings(m.tracked),
        identifierKeys: strings(m.identifierKeys),
        rows,
        changes: getChanges(m.key as ModuleKey),
      };
    });
  return { messages, page: { path: str(page.path, 100), title: str(page.title, 80) }, modules };
}

/** AAVA when it's fully configured, otherwise Claude when its key is set, otherwise none. */
function provider(): ChatProvider | null {
  if (config.aavaApiKey && config.aavaAgentId && config.aavaUserEmail) return 'aava';
  if (config.anthropicApiKey) return 'claude';
  return null;
}

chatRouter.get('/', (_req, res) => {
  res.json({ ready: provider() !== null, provider: provider() });
});

chatRouter.post('/', limiter, async (req, res, next) => {
  try {
    const active = provider();
    if (!active) {
      res.status(503).json({ error: 'The assistant isn’t set up yet. An admin needs to add the AAVA settings to backend/.env and restart the server.' });
      return;
    }
    const allowed = toProfile(req.user!).modules;
    const chat = parse(req.body, allowed);
    // Log usage, never the content (it may contain sensitive data).
    console.log(`[assistant] ${req.user!.username} → ${active}: question (${chat.messages.at(-1)!.content.length} chars, ${chat.modules.length} workstreams)`);

    let text: string;
    try {
      text = active === 'aava' ? await askAava(chat) : await askClaude(chat);
    } catch (err) {
      console.error(`[assistant] ${active} request failed:`, (err as Error).message);
      res.status(502).json({ error: 'The assistant couldn’t get an answer right now. Please try again in a moment.' });
      return;
    }
    const { reply, links } = parseReply(text, chat.modules);
    res.json({ reply: reply || 'Sorry, I couldn’t find an answer to that in your data.', links, provider: active });
  } catch (err) {
    if (err instanceof BadRequest) res.status(400).json({ error: err.message });
    else next(err);
  }
});
