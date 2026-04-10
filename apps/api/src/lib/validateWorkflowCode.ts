import { existsSync } from 'node:fs';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'acorn';
import type {
  ArrowFunctionExpression,
  ExportDefaultDeclaration,
  ExportNamedDeclaration,
  ExportSpecifier,
  FunctionDeclaration,
  FunctionExpression,
  Program,
  VariableDeclaration,
} from 'acorn';
import {
  WORKFLOW_RUN_EXPORT,
  WORKFLOW_VALIDATION_ERROR_CODE,
} from 'shared';
import { ServiceError } from '../errors.js';

function validationError(message: string): ServiceError {
  return new ServiceError(400, message, {
    code: WORKFLOW_VALIDATION_ERROR_CODE,
  });
}

function getExportedName(spec: ExportSpecifier): string {
  if (spec.exported.type === 'Identifier') {
    return spec.exported.name;
  }
  return String((spec.exported as { value: string }).value);
}

function isAsyncRunnableExpression(
  node: ArrowFunctionExpression | FunctionExpression
): boolean {
  return node.async;
}

/**
 * Ensures the module exports an async `run` binding (inline export or `export { run }`
 * with a prior async `run` declaration).
 */
function hasAsyncRunExport(program: Program): boolean {
  const body = program.body;

  for (const stmt of body) {
    if (stmt.type === 'ExportNamedDeclaration') {
      const ex = stmt as ExportNamedDeclaration;
      const decl = ex.declaration;
      if (decl?.type === 'FunctionDeclaration' && decl.id?.name === WORKFLOW_RUN_EXPORT) {
        return decl.async;
      }
      if (decl?.type === 'VariableDeclaration') {
        for (const d of decl.declarations) {
          if (
            d.id.type === 'Identifier' &&
            d.id.name === WORKFLOW_RUN_EXPORT &&
            d.init
          ) {
            if (
              (d.init.type === 'ArrowFunctionExpression' ||
                d.init.type === 'FunctionExpression') &&
              isAsyncRunnableExpression(d.init)
            ) {
              return true;
            }
            return false;
          }
        }
      }
    }
    if (stmt.type === 'ExportDefaultDeclaration') {
      const d = (stmt as ExportDefaultDeclaration).declaration;
      if (
        d.type === 'FunctionDeclaration' &&
        d.id?.name === WORKFLOW_RUN_EXPORT &&
        d.async
      ) {
        return true;
      }
    }
  }

  let runBindingAsync: boolean | null = null;
  for (const stmt of body) {
    if (stmt.type === 'FunctionDeclaration') {
      const fd = stmt as FunctionDeclaration;
      if (fd.id?.name === WORKFLOW_RUN_EXPORT) {
        runBindingAsync = fd.async;
      }
    }
    if (stmt.type === 'VariableDeclaration') {
      const vd = stmt as VariableDeclaration;
      for (const d of vd.declarations) {
        if (
          d.id.type === 'Identifier' &&
          d.id.name === WORKFLOW_RUN_EXPORT &&
          d.init &&
          (d.init.type === 'ArrowFunctionExpression' ||
            d.init.type === 'FunctionExpression')
        ) {
          runBindingAsync = isAsyncRunnableExpression(d.init);
        }
      }
    }
  }

  if (runBindingAsync !== true) {
    return false;
  }

  for (const stmt of body) {
    if (stmt.type === 'ExportNamedDeclaration') {
      const ex = stmt as ExportNamedDeclaration;
      if (ex.specifiers?.length) {
        for (const sp of ex.specifiers) {
          if (sp.type === 'ExportSpecifier' && getExportedName(sp) === WORKFLOW_RUN_EXPORT) {
            return true;
          }
        }
      }
    }
  }

  return false;
}

/**
 * With `tsx src/...`, `import.meta.url` points at `.ts` under `src/lib/`, so the
 * sibling `workflowSmokeWorker.js` does not exist until build. Prefer compiled
 * `dist/lib/workflowSmokeWorker.js` in that case.
 */
function resolveSmokeWorkerUrl(): URL {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const nextToThis = path.join(dir, 'workflowSmokeWorker.js');
  if (existsSync(nextToThis)) {
    return pathToFileURL(nextToThis);
  }
  const fromApiDist = path.resolve(dir, '../../dist/lib/workflowSmokeWorker.js');
  if (existsSync(fromApiDist)) {
    return pathToFileURL(fromApiDist);
  }
  throw new Error(
    `Missing workflowSmokeWorker.js (run yarn workspace api build). Tried: ${nextToThis}; ${fromApiDist}`
  );
}

/**
 * Run smoke test in a worker so sync infinite loops in `run()` cannot block the
 * API timeout (main-thread `Promise.race` would not fire if the event loop is stuck).
 */
function runSmokeInWorker(
  code: string,
  smokeTimeoutMs: number
): Promise<void> {
  return new Promise((resolve, reject) => {
    let workerUrl: URL;
    try {
      workerUrl = resolveSmokeWorkerUrl();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      reject(
        new ServiceError(
          500,
          `Workflow validation worker is unavailable. ${msg}`
        )
      );
      return;
    }
    const worker = new Worker(workerUrl, {
      workerData: { code },
      // Node supports ESM workers; @types/node may lag this option.
      // @ts-expect-error — `type` is valid at runtime (Node 20+)
      type: 'module',
    });

    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      void worker.terminate().catch(() => {});
      reject(validationError('Workflow validation timed out'));
    }, smokeTimeoutMs);

    const done = (err: ServiceError | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void worker.terminate().catch(() => {});
      if (err) reject(err);
      else resolve();
    };

    worker.on('message', (msg: { ok: boolean; error?: string }) => {
      if (msg.ok) {
        done(null);
      } else {
        done(
          validationError(
            `Workflow run failed: ${msg.error ?? 'unknown error'}`
          )
        );
      }
    });
    worker.on('error', (err) => {
      done(validationError(err.message));
    });
    worker.on('exit', (exitCode) => {
      if (settled) return;
      if (exitCode !== 0) {
        done(validationError('Workflow validation timed out'));
      }
    });
  });
}

/**
 * Parse, verify export contract, and run a short smoke execution of `run`.
 * Smoke runs in a worker thread; Phase 6 will isolate execution in a sandbox.
 */
export async function validateWorkflowCode(
  source: string,
  options: { smokeTimeoutMs: number }
): Promise<void> {
  let program: Program;
  try {
    program = parse(source, {
      ecmaVersion: 'latest',
      sourceType: 'module',
    }) as Program;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw validationError(`Invalid JavaScript: ${msg}`);
  }

  if (!hasAsyncRunExport(program)) {
    throw validationError(
      `Workflow must export async function ${WORKFLOW_RUN_EXPORT}() (ES module)`
    );
  }

  await runSmokeInWorker(source, options.smokeTimeoutMs);
}
