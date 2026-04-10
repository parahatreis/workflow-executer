import { ServiceError } from '../errors.js';

export type E2bInvokeGateOptions = {
  maxCreatesPerSecond: number;
  maxConcurrent: number;
};

/**
 * In-process limits only (per API process). For multiple instances, lower caps or use Redis later.
 */
export function createE2bInvokeGate(options: E2bInvokeGateOptions) {
  let concurrent = 0;
  /** Timestamps of sandbox creations in the last 1s window. */
  const createTimestamps: number[] = [];

  return {
    acquire(): void {
      const now = Date.now();
      while (createTimestamps.length > 0 && createTimestamps[0] < now - 1000) {
        createTimestamps.shift();
      }
      if (createTimestamps.length >= options.maxCreatesPerSecond) {
        throw new ServiceError(
          429,
          'Sandbox creation rate limit exceeded. Try again shortly.',
          undefined,
          { 'Retry-After': '1' }
        );
      }
      if (concurrent >= options.maxConcurrent) {
        throw new ServiceError(
          503,
          'Too many concurrent workflow runs. Try again shortly.',
          undefined,
          { 'Retry-After': '5' }
        );
      }
      createTimestamps.push(now);
      concurrent += 1;
    },

    release(): void {
      concurrent = Math.max(0, concurrent - 1);
    },
  };
}
