import { AuthenticationError } from '@e2b/sdk';
import type { InvokeWorkflowResponse } from 'shared';
import {
  WORKFLOW_RUN_INPUT_SCHEMA_VERSION,
  workflowRunInputEnvelopeSchema,
} from 'shared';
import { ServiceError } from '../errors.js';
import { createE2bInvokeGate } from '../lib/e2bInvokeGate.js';
import type { createWorkflowRepository } from '../repositories/workflow.repository.js';
import type { createWorkflowRunRepository } from '../repositories/workflowRun.repository.js';
import type { WorkflowCodeStorage } from '../lib/workflowCodeStorage.js';
import { runWorkflowInSandbox } from '../lib/workflowSandbox.js';

export function createInvokeWorkflowService(
  workflowRepo: ReturnType<typeof createWorkflowRepository>,
  workflowRunRepo: ReturnType<typeof createWorkflowRunRepository>,
  codeStorage: WorkflowCodeStorage,
  options: {
    e2bApiKey: string | undefined;
    e2bTemplateId: string | undefined;
    invokeTimeoutMs: number;
    e2bInvokeGate: ReturnType<typeof createE2bInvokeGate>;
  }
) {
  const { e2bApiKey, e2bTemplateId, invokeTimeoutMs, e2bInvokeGate } =
    options;

  return {
    invokeWorkflow: async (
      slug: string,
      payload: Record<string, unknown>
    ): Promise<InvokeWorkflowResponse> => {
      if (!e2bApiKey) {
        throw new ServiceError(
          503,
          'Workflow invoke is not configured (missing E2B_API_KEY)'
        );
      }

      const wf = await workflowRepo.findBySlug(slug);
      if (!wf) {
        throw new ServiceError(404, 'Workflow not found');
      }
      if (wf.status !== 'active') {
        throw new ServiceError(409, 'Workflow is not active', {
          status: wf.status,
        });
      }

      const code = await codeStorage.readCode(wf.id);
      if (code === null) {
        throw new ServiceError(500, 'Workflow code file not found');
      }

      e2bInvokeGate.acquire();

      let runRow:
        | Awaited<
            ReturnType<
              ReturnType<typeof createWorkflowRunRepository>['insertPending']
            >
          >
        | undefined;
      try {
        runRow = await workflowRunRepo.insertPending(wf.id);

        const envelope = workflowRunInputEnvelopeSchema.parse({
          schemaVersion: WORKFLOW_RUN_INPUT_SCHEMA_VERSION,
          payload,
          triggeredAt: new Date().toISOString(),
          workflowId: wf.id,
          invocationId: runRow.id,
        });

        try {
          const sandboxResult = await runWorkflowInSandbox({
            source: code,
            input: envelope,
            apiKey: e2bApiKey,
            templateId: e2bTemplateId,
            timeoutMs: invokeTimeoutMs,
          });

          if (sandboxResult.ok) {
            await workflowRunRepo.updateResult(runRow.id, {
              status: 'success',
              result: sandboxResult.result,
              error: null,
            });
            return {
              runId: runRow.id,
              status: 'success',
              result: sandboxResult.result,
            };
          }

          await workflowRunRepo.updateResult(runRow.id, {
            status: 'error',
            result: null,
            error: sandboxResult.error,
          });
          return {
            runId: runRow.id,
            status: 'error',
            error: sandboxResult.error,
          };
        } catch (err) {
          if (err instanceof ServiceError) {
            if (runRow) {
              await workflowRunRepo.updateResult(runRow.id, {
                status: 'error',
                result: null,
                error: err.message,
              });
            }
            throw err;
          }
          const message =
            err instanceof AuthenticationError
              ? 'Sandbox authentication failed'
              : err instanceof Error
                ? err.message
                : String(err);
          if (runRow) {
            await workflowRunRepo.updateResult(runRow.id, {
              status: 'error',
              result: null,
              error: message,
            });
          }
          throw new ServiceError(500, 'Workflow execution failed');
        }
      } finally {
        e2bInvokeGate.release();
      }
    },
  };
}
