/**
 * Workflow modules are stored as ESM `.js` files (`<workflow_id>.js`).
 *
 * The API validates (Phase 4) that source:
 * - Parses as JavaScript (TypeScript and other languages are rejected).
 * - Exports an **async** function named {@link WORKFLOW_RUN_EXPORT}.
 */

/** Name of the required exported entrypoint. */
export const WORKFLOW_RUN_EXPORT = 'run' as const;

/** Returned in API error payloads when workflow source fails Phase 4 validation. */
export const WORKFLOW_VALIDATION_ERROR_CODE = 'WORKFLOW_VALIDATION_FAILED' as const;

/**
 * Input passed to `run` during validation smoke tests and (later) invocations.
 * Extend when the public invoke API defines a real payload shape.
 */
export type WorkflowRunInput = Record<string, never>;
