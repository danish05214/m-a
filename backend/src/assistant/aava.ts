import { randomUUID } from 'node:crypto';
import { config } from '../config.js';
import { RULES, dataText, historyText, pageText, question } from './context.js';
import type { ChatRequest } from './types.js';

/**
 * AAVA agent API:
 *   POST {AAVA_BASE_URL}/agents/execute   Authorization: Bearer <AAVA_API_KEY>
 *   { agentId, executionId (new per call), userInputs: { "{{name}}": value }, user }
 * The input names must match the variables saved on the agent (the braces are part of the key).
 */
export const AAVA_INPUTS = {
  question: '{{user_question}}',
  data: '{{workstream_data}}',
  history: '{{conversation_history}}',
  page: '{{current_page}}',
} as const;

export class AavaError extends Error {}

/** Keys that usually hold an agent's answer, most likely first. */
const ANSWER_KEYS = [
  'answer', 'final_answer', 'finalAnswer', 'output', 'final_output', 'finalOutput', 'response', 'result',
  'text', 'content', 'message', 'data', 'outputs', 'agentResponse', 'agent', 'agents', 'choices', 'messages',
];

/** Agent settings that AAVA echoes back: never the answer. */
const NOT_ANSWER = new Set([
  'description', 'name', 'user', 'userInputs', 'source', 'workflowId', 'executionId', 'agentId', 'id',
  'role', 'goal', 'backstory', 'instructions', 'prompt', 'systemPrompt', 'expectedOutput', 'expected_output',
  'model', 'modelName', 'file_download_url', 'status', 'type', 'createdAt', 'updatedAt', 'tools', 'config',
]);

/** Finds the answer text in AAVA's reply without depending on one exact shape. */
export function extractAnswer(body: unknown, depth = 0): string | null {
  if (depth > 10 || body == null) return null;
  if (typeof body === 'string') {
    const s = body.trim();
    if (!s) return null;
    if ((s.startsWith('{') && s.endsWith('}')) || (s.startsWith('[') && s.endsWith(']'))) {
      try {
        return extractAnswer(JSON.parse(s), depth + 1) ?? s;
      } catch {
        /* not JSON: it's the answer */
      }
    }
    return s;
  }
  if (Array.isArray(body)) {
    // Several outputs (e.g. one per agent in a workflow): the last one is the final answer.
    for (let i = body.length - 1; i >= 0; i--) {
      const found = extractAnswer(body[i], depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (typeof body === 'object') {
    const obj = body as Record<string, unknown>;
    for (const key of ANSWER_KEYS) {
      if (key in obj) {
        const found = extractAnswer(obj[key], depth + 1);
        if (found) return found;
      }
    }
    // Objects keyed by agent name or step number: try every value except echoed settings, last first.
    const rest = Object.entries(obj).filter(([k, v]) => !ANSWER_KEYS.includes(k) && !NOT_ANSWER.has(k) && v && typeof v === 'object');
    for (let i = rest.length - 1; i >= 0; i--) {
      const found = extractAnswer(rest[i]![1], depth + 1);
      if (found) return found;
    }
    // Last resort: the longest text field that isn't a name, id, link or echoed setting.
    const texts = Object.entries(obj)
      .filter(([k, v]) => typeof v === 'string' && !NOT_ANSWER.has(k) && !/(name|id|url|uri|path|time|date|at)$/i.test(k))
      .map(([, v]) => (v as string).trim())
      .filter((v) => v.length > 20)
      .sort((x, y) => y.length - x.length);
    if (texts[0]) return texts[0];
  }
  return null;
}

/** Shape of a reply, without its values (only string lengths and status words) — safe to log. */
const shapeOf = (v: unknown, key = '', depth = 0): string => {
  if (typeof v === 'string') return /status|state/i.test(key) ? `"${v.slice(0, 30)}"` : `string(${v.length})`;
  if (v == null || typeof v !== 'object') return v === null ? 'null' : typeof v;
  if (depth > 8) return Array.isArray(v) ? '[…]' : '{…}';
  if (Array.isArray(v)) return `[${v.length}× ${v.length ? shapeOf(v.at(-1), key, depth + 1) : ''}]`;
  return `{${Object.entries(v).slice(0, 25).map(([k, x]) => `${k}:${shapeOf(x, k, depth + 1)}`).join(', ')}}`;
};

export async function askAava(req: ChatRequest): Promise<string> {
  const { aavaBaseUrl, aavaApiKey, aavaAgentId, aavaUserEmail, aavaTimeoutSeconds } = config;
  const payload = {
    agentId: Number(aavaAgentId),
    executionId: randomUUID(),
    userInputs: {
      [AAVA_INPUTS.question]: question(req),
      [AAVA_INPUTS.data]: `${RULES}\n\n${dataText(req)}`,
      [AAVA_INPUTS.history]: historyText(req),
      [AAVA_INPUTS.page]: pageText(req),
    },
    user: aavaUserEmail,
  };

  let res: Response;
  try {
    res = await fetch(`${aavaBaseUrl.replace(/\/+$/, '')}/agents/execute`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${aavaApiKey}` },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(aavaTimeoutSeconds * 1000),
    });
  } catch (err) {
    const name = (err as Error).name;
    throw new AavaError(name === 'TimeoutError' ? `AAVA didn't answer within ${aavaTimeoutSeconds}s` : `Couldn't reach AAVA (${name})`);
  }

  const raw = await res.text();
  if (!res.ok) throw new AavaError(`AAVA returned HTTP ${res.status}: ${raw.slice(0, 200)}`);
  let body: unknown = raw;
  try {
    body = JSON.parse(raw);
  } catch {
    /* plain-text reply */
  }
  const answer = extractAnswer(body);
  if (!answer) throw new AavaError(`AAVA replied, but no answer text was found. Reply shape: ${shapeOf(body)}`);
  return answer;
}
