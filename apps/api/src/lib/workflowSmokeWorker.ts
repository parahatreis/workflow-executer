import { parentPort, workerData } from 'node:worker_threads';

const { code } = workerData as { code: string };

async function main(): Promise<void> {
  const dataUrl =
    'data:text/javascript;charset=utf-8,' + encodeURIComponent(code);
  const mod = (await import(dataUrl)) as {
    run?: (input: Record<string, unknown>) => unknown;
  };
  const run = mod.run;
  if (typeof run !== 'function') {
    throw new Error('Module must export function run');
  }
  const stub: Record<string, never> = {};
  await run(stub);
}

main()
  .then(() => parentPort?.postMessage({ ok: true as const }))
  .catch((err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    parentPort?.postMessage({ ok: false as const, error: msg });
  });
