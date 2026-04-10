import path from 'node:path';
import { z } from 'zod';
import { MONOREPO_ROOT } from './lib/repoRoot.js';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string().url(),
  API_PORT: z.coerce.number().int().positive().default(3001),
  /** Directory for `<workflow_id>.js` files. Absolute, or relative to monorepo root. */
  WORKFLOW_CODE_DIR: z.string().min(1).default('data/workflow-code'),
  /** Max UTF-8 byte length for workflow source (JSON body limit should exceed this). */
  MAX_WORKFLOW_CODE_BYTES: z.coerce.number().int().positive().default(1_048_576),
  /** Max time for Phase 4 smoke execution of `run()` (dynamic import + await). */
  WORKFLOW_VALIDATE_TIMEOUT_MS: z.coerce.number().int().positive().default(2_000),
  /** E2B API key for workflow invoke sandbox (optional — invoke returns 503 if missing). */
  E2B_API_KEY: z.string().min(1).optional(),
  /** Optional E2B template id or name; default sandbox template if unset. */
  E2B_TEMPLATE_ID: z.string().min(1).optional(),
  /** Wall-clock cap for a single `run()` inside the sandbox (≤ 60s recommended). */
  WORKFLOW_INVOKE_TIMEOUT_MS: z.coerce.number().int().positive().max(60_000).default(60_000),
  /**
   * Public base URL for `invokeUrl` in API responses (no trailing slash).
   * If unset, derived from `Host` / `X-Forwarded-*` on each request when possible.
   */
  PUBLIC_API_BASE_URL: z.string().url().optional(),
  /**
   * Inserted after the public base and before `/w/.../invoke` (e.g. `/api` when the web app proxies `/api` → API).
   */
  INVOKE_URL_PREFIX: z.string().default(''),
  /** When true, `X-Forwarded-For` first hop is used for invoke rate-limit keys (behind a trusted proxy). */
  TRUST_PROXY: z
    .string()
    .default('false')
    .transform((v) => v === 'true' || v === '1'),
  /** Max invoke requests per client per window (Fastify layer). */
  INVOKE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),
  INVOKE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  /** Defaults: hobby 1/s and 20 concurrent; pro 5/s and 100 — see https://e2b.dev/docs/sandbox/rate-limits */
  E2B_PLAN_TIER: z.enum(['hobby', 'pro']).default('hobby'),
  /** Override creates/sec (defaults from tier if unset). */
  E2B_MAX_SANDBOX_CREATES_PER_SECOND: z.coerce.number().int().positive().optional(),
  /** Override max concurrent sandboxes (defaults from tier if unset). */
  E2B_MAX_CONCURRENT_SANDBOXES: z.coerce.number().int().positive().optional(),
});

export type Env = z.infer<typeof envSchema> & {
  resolvedWorkflowCodeDir: string;
  e2bEffectiveMaxCreatesPerSecond: number;
  e2bEffectiveMaxConcurrent: number;
};

export function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Invalid environment:', parsed.error.flatten().fieldErrors);
    throw new Error('Invalid environment variables');
  }
  const data = parsed.data;
  const raw = data.WORKFLOW_CODE_DIR;
  const resolvedWorkflowCodeDir = path.isAbsolute(raw)
    ? raw
    : path.resolve(MONOREPO_ROOT, raw);
  const tierDefaults =
    data.E2B_PLAN_TIER === 'pro'
      ? { creates: 5, concurrent: 100 }
      : { creates: 1, concurrent: 20 };
  const e2bEffectiveMaxCreatesPerSecond =
    data.E2B_MAX_SANDBOX_CREATES_PER_SECOND ?? tierDefaults.creates;
  const e2bEffectiveMaxConcurrent =
    data.E2B_MAX_CONCURRENT_SANDBOXES ?? tierDefaults.concurrent;
  return {
    ...data,
    resolvedWorkflowCodeDir,
    e2bEffectiveMaxCreatesPerSecond,
    e2bEffectiveMaxConcurrent,
  };
}
