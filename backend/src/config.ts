import { randomBytes } from 'node:crypto';

// Load backend/.env when present (Node 22+ built-in, no dotenv dependency).
try {
  process.loadEnvFile();
} catch {
  /* no .env file — rely on real environment variables */
}

const env = process.env;
const isProduction = env.NODE_ENV === 'production';

function jwtSecret(): string {
  if (env.JWT_SECRET && env.JWT_SECRET.length >= 32) return env.JWT_SECRET;
  if (isProduction) {
    throw new Error('JWT_SECRET must be set to at least 32 characters in production.');
  }
  if (env.JWT_SECRET) console.warn('[config] JWT_SECRET is shorter than 32 characters — using a random secret instead.');
  else console.warn('[config] JWT_SECRET not set — using a random secret. Sessions reset when the server restarts.');
  return randomBytes(48).toString('base64url');
}

/** Treats empty values and the .env placeholders as "not set". */
function real(value: string | undefined): string | undefined {
  const v = value?.trim();
  return v && !/^(your-|the-new-)/.test(v) ? v : undefined;
}

export const config = {
  isProduction,
  port: Number(env.PORT) || 4310,
  jwtSecret: jwtSecret(),
  sessionHours: Math.min(Math.max(Number(env.SESSION_HOURS) || 8, 1), 24),
  sessionCookie: 'sot_align_session',
  corsOrigins: (env.CORS_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  /** Folder for the user store (users.json). */
  dataDir: env.DATA_DIR || 'data',
  /** Folder with the source spreadsheets (read once to seed the workstream data). */
  mockDataDir: env.MOCK_DATA_DIR || 'mock-data',
  /** Folder with one sub-folder per workstream (Vendor, Contract, Application); a saved .xlsx there is synced automatically. */
  excelDir: env.EXCEL_DIR || 'excel',
  /** How often the Excel folders are checked for changes. */
  excelPollSeconds: Math.min(Math.max(Number(env.EXCEL_POLL_SECONDS) || 5, 2), 300),
  /** Assistant via AAVA (used when all AAVA values are set). */
  aavaBaseUrl: env.AAVA_BASE_URL || 'https://int-ai.aava.ai',
  aavaApiKey: real(env.AAVA_API_KEY),
  aavaAgentId: /^\d+$/.test(env.AAVA_AGENT_ID?.trim() ?? '') ? env.AAVA_AGENT_ID!.trim() : undefined,
  aavaUserEmail: real(env.AAVA_USER_EMAIL),
  aavaTimeoutSeconds: Math.min(Math.max(Number(env.AAVA_TIMEOUT_SECONDS) || 120, 10), 300),
  /** Assistant via Claude (used only when AAVA isn't configured). */
  anthropicApiKey: env.ANTHROPIC_API_KEY || undefined,
  anthropicModel: env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
  demoUsersEnabled: !isProduction || env.ALLOW_DEMO_USERS === 'true',
} as const;
