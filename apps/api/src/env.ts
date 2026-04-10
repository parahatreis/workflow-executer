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
});

export type Env = z.infer<typeof envSchema> & {
  resolvedWorkflowCodeDir: string;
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
  return { ...data, resolvedWorkflowCodeDir };
}
