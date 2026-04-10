import { parentPort, workerData } from 'node:worker_threads';
import { WORKFLOW_RUN_INPUT_SMOKE_STUB } from 'shared';

const { code } = workerData as { code: string };

async function main(): Promise<void> {
  const dataUrl =
    'data:text/javascript;charset=utf-8,' + encodeURIComponent(code);
  const mod = (await import(dataUrl)) as {
    run?: (input: typeof WORKFLOW_RUN_INPUT_SMOKE_STUB) => unknown;
  };
  const run = mod.run;
  if (typeof run !== 'function') {
    throw new Error('Module must export function run');
  }
  await run(WORKFLOW_RUN_INPUT_SMOKE_STUB);
}

main()
  .then(() => parentPort?.postMessage({ ok: true as const }))
  .catch((err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    parentPort?.postMessage({ ok: false as const, error: msg });
  });
