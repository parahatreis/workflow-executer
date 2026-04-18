import {
  CommandExitError,
  RateLimitError,
  Sandbox,
  TimeoutError,
} from '@e2b/sdk';
import type { WorkflowRunInput } from 'shared';
import { ServiceError } from '../errors.js';

const WORK_DIR = '/tmp/workflow-executor';

/** Bootstrap: load user module, run `run(input)`, write JSON result. */
const RUNNER_SOURCE = `
import { readFile, writeFile } from 'node:fs/promises';

async function main() {
  const raw = await readFile('${WORK_DIR}/input.json', 'utf8').catch(() => '{}');
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    input = {};
  }
  let mod;
  try {
    mod = await import('./user-workflow.mjs');
  } catch (e) {
    const err = e instanceof Error ? e.message : String(e);
    await writeFile(
      '${WORK_DIR}/result.json',
      JSON.stringify({ ok: false, kind: 'load', error: err })
    );
    process.exit(1);
  }
  const run = mod.run;
  if (typeof run !== 'function') {
    await writeFile(
      '${WORK_DIR}/result.json',
      JSON.stringify({ ok: false, kind: 'export', error: 'Exported run is not a function' })
    );
    process.exit(1);
  }
  try {
    const result = await run(input);
    await writeFile(
      '${WORK_DIR}/result.json',
      JSON.stringify({ ok: true, result })
    );
  } catch (e) {
    const err = e instanceof Error ? e.message : String(e);
    await writeFile(
      '${WORK_DIR}/result.json',
      JSON.stringify({ ok: false, kind: 'run', error: err })
    );
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
`;

export type SandboxRunResult =
  | { ok: true; result: unknown }
  | { ok: false; kind: 'load' | 'export' | 'run'; error: string };

export type RunWorkflowInSandboxParams = {
  source: string;
  input: WorkflowRunInput;
  apiKey: string;
  templateId?: string;
  /** Command + sandbox lifetime budget (ms). */
  timeoutMs: number;
};

/**
 * Run validated workflow source in an e2b sandbox: import `run`, execute with JSON input, return serializable result or structured error.
 */
export async function runWorkflowInSandbox(
  params: RunWorkflowInSandboxParams
): Promise<SandboxRunResult> {
  const { source, input, apiKey, templateId, timeoutMs } = params;
  const sandboxLifetimeMs = Math.min(timeoutMs + 60_000, 3_600_000);

  let sandbox: InstanceType<typeof Sandbox>;
  try {
    sandbox = templateId
      ? await Sandbox.create(templateId, {
          apiKey,
          timeoutMs: sandboxLifetimeMs,
        })
      : await Sandbox.create({
          apiKey,
          timeoutMs: sandboxLifetimeMs,
        });
  } catch (err) {
    if (err instanceof RateLimitError) {
      throw new ServiceError(
        429,
        'E2B platform rate limit exceeded',
        { code: 'E2B_RATE_LIMIT' },
        { 'Retry-After': '60' }
      );
    }
    throw err;
  }

  try {
    await sandbox.files.makeDir(WORK_DIR, { requestTimeoutMs: 30_000 });
    await sandbox.files.write(`${WORK_DIR}/user-workflow.mjs`, source);
    await sandbox.files.write(
      `${WORK_DIR}/input.json`,
      JSON.stringify(input)
    );
    await sandbox.files.write(`${WORK_DIR}/run.mjs`, RUNNER_SOURCE);

    const cmdTimeout = Math.max(1_000, timeoutMs);
    try {
      await sandbox.commands.run(`node run.mjs`, {
        cwd: WORK_DIR,
        timeoutMs: cmdTimeout,
      });
    } catch (err) {
      if (err instanceof TimeoutError) {
        return {
          ok: false,
          kind: 'run',
          error: 'Workflow execution timed out',
        };
      }
      if (!(err instanceof CommandExitError)) {
        throw err;
      }
      // Non-zero exit may still have written result.json (expected error path).
    }

    let resultRaw: string;
    try {
      resultRaw = await sandbox.files.read(`${WORK_DIR}/result.json`, {
        requestTimeoutMs: 30_000,
      });
    } catch {
      return {
        ok: false,
        kind: 'run',
        error: 'No result file from workflow run',
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(resultRaw) as unknown;
    } catch {
      return { ok: false, kind: 'run', error: 'Invalid JSON from workflow runner' };
    }

    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'ok' in parsed &&
      (parsed as { ok: unknown }).ok === true &&
      'result' in parsed
    ) {
      return { ok: true, result: (parsed as { result: unknown }).result };
    }
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'ok' in parsed &&
      (parsed as { ok: unknown }).ok === false &&
      'error' in parsed
    ) {
      const p = parsed as { kind?: string; error?: string };
      const kind =
        p.kind === 'load' || p.kind === 'export' || p.kind === 'run'
          ? p.kind
          : 'run';
      return {
        ok: false,
        kind,
        error: typeof p.error === 'string' ? p.error : 'Workflow error',
      };
    }

    return { ok: false, kind: 'run', error: 'Unexpected runner output' };
  } finally {
    await sandbox.kill().catch(() => {});
  }
}

