/**
 * Workflow modules are stored as ESM `.js` files (`<workflow_id>.js`).
 *
 * The API validates (Phase 4) that source:
 * - Parses as JavaScript (TypeScript and other languages are rejected).
 * - Exports an **async** function named {@link WORKFLOW_RUN_EXPORT}.
 */

import type { WorkflowRunInput } from './types.js';

/** Name of the required exported entrypoint. */
export const WORKFLOW_RUN_EXPORT = 'run' as const;

/** Returned in API error payloads when workflow source fails Phase 4 validation. */
export const WORKFLOW_VALIDATION_ERROR_CODE = 'WORKFLOW_VALIDATION_FAILED' as const;

/**
 * Input passed to `run` during validation smoke tests and invocations.
 * Re-exported type from the versioned Zod schema in `schemas/workflows`.
 */
export type { WorkflowRunInput };

/**
 * Stub passed to `run()` in Phase 4 smoke validation — matches {@link WorkflowRunInput} shape.
 */
export const WORKFLOW_RUN_INPUT_SMOKE_STUB = {
  schemaVersion: 1 as const,
  payload: {},
  triggeredAt: '1970-01-01T00:00:00.000Z',
  workflowId: '00000000-0000-0000-0000-000000000000',
  invocationId: '00000000-0000-0000-0000-000000000001',
} satisfies WorkflowRunInput;
