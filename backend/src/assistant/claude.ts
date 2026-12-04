import { config } from '../config.js';
import { RULES, dataText, pageText } from './context.js';
import type { ChatRequest } from './types.js';

/** Claude (Anthropic Messages API). Used only when ANTHROPIC_API_KEY is set and AAVA isn't configured. */
export async function askClaude(req: ChatRequest): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': config.anthropicApiKey!, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: config.anthropicModel,
      max_tokens: 900,
      system: `${RULES}\n\nThe user is on the page ${pageText(req)}.\n\n<data>\n${dataText(req)}\n</data>`,
      messages: req.messages.slice(-12),
    }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!res.ok) throw new Error(`Claude API returned HTTP ${res.status}`);
  const body = (await res.json()) as { content?: { type: string; text?: string }[] };
  return (body.content ?? []).filter((b) => b.type === 'text').map((b) => b.text ?? '').join('\n').trim();
}
