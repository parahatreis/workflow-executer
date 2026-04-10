import type { CreateWorkflowRequest, UpdateWorkflowRequest } from 'shared';
import { workflowRuns } from 'shared/db';
import { ServiceError } from '../errors.js';
import { validateWorkflowCode } from '../lib/validateWorkflowCode.js';
import type { WorkflowCodeStorage } from '../lib/workflowCodeStorage.js';
import type { createUserRepository } from '../repositories/user.repository.js';
import type { createWorkflowRepository } from '../repositories/workflow.repository.js';
import type { createWorkflowRunRepository } from '../repositories/workflowRun.repository.js';

function isPgUniqueViolation(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('unique') || msg.includes('duplicate');
}

function isPgForeignKeyViolation(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('foreign key') || msg.includes('violates');
}

function assertCodeSize(code: string, maxBytes: number): void {
  const n = Buffer.byteLength(code, 'utf8');
  if (n > maxBytes) {
    throw new ServiceError(
      413,
      `Workflow code exceeds maximum size (${maxBytes} bytes)`
    );
  }
}

type WorkflowRunRow = typeof workflowRuns.$inferSelect;

function serializeWorkflowRunRow(row: WorkflowRunRow) {
  return {
    id: row.id,
    workflowId: row.workflowId,
    status: row.status,
    result: row.result ?? undefined,
    error: row.error ?? undefined,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : String(row.createdAt),
  };
}

export function createWorkflowService(
  workflowRepo: ReturnType<typeof createWorkflowRepository>,
  userRepo: ReturnType<typeof createUserRepository>,
  workflowRunRepo: ReturnType<typeof createWorkflowRunRepository>,
  codeStorage: WorkflowCodeStorage,
  maxCodeBytes: number,
  workflowValidateTimeoutMs: number
) {
  return {
    listWorkflows: (userId?: string) =>
      userId
        ? workflowRepo.findAllByUserId(userId)
        : workflowRepo.findAll(),

    getWorkflowById: async (id: string) => {
      const row = await workflowRepo.findById(id);
      if (!row) {
        throw new ServiceError(404, 'Workflow not found');
      }
      return row;
    },

    getWorkflowCode: async (id: string) => {
      const wf = await workflowRepo.findById(id);
      if (!wf) {
        throw new ServiceError(404, 'Workflow not found');
      }
      const code = await codeStorage.readCode(id);
      if (code === null) {
        throw new ServiceError(404, 'Workflow code file not found');
      }
      return { code };
    },

    listWorkflowRuns: async (workflowId: string) => {
      const wf = await workflowRepo.findById(workflowId);
      if (!wf) {
        throw new ServiceError(404, 'Workflow not found');
      }
      const rows = await workflowRunRepo.findByWorkflowId(workflowId);
      return rows.map(serializeWorkflowRunRow);
    },

    createWorkflow: async (input: CreateWorkflowRequest) => {
      assertCodeSize(input.code, maxCodeBytes);
      await validateWorkflowCode(input.code, {
        smokeTimeoutMs: workflowValidateTimeoutMs,
      });
      const owner = await userRepo.findById(input.userId);
      if (!owner) {
        throw new ServiceError(400, 'Invalid userId');
      }
      let row;
      try {
        row = await workflowRepo.insert({
          userId: input.userId,
          name: input.name,
          slug: input.slug,
          status: input.status ?? 'draft',
        });
      } catch (err) {
        if (isPgUniqueViolation(err)) {
          throw new ServiceError(409, 'Slug already exists');
        }
        if (isPgForeignKeyViolation(err)) {
          throw new ServiceError(400, 'Invalid userId');
        }
        throw err;
      }
      try {
        await codeStorage.writeCode(row.id, input.code);
      } catch {
        await workflowRepo.deleteById(row.id);
        await codeStorage.deleteCode(row.id).catch(() => {});
        throw new ServiceError(500, 'Failed to persist workflow code');
      }
      return row;
    },

    updateWorkflow: async (id: string, input: UpdateWorkflowRequest) => {
      const existing = await workflowRepo.findById(id);
      if (!existing) {
        throw new ServiceError(404, 'Workflow not found');
      }
      if (input.code !== undefined) {
        assertCodeSize(input.code, maxCodeBytes);
        await validateWorkflowCode(input.code, {
          smokeTimeoutMs: workflowValidateTimeoutMs,
        });
      }

      const dbPatch: {
        name?: string;
        slug?: string;
        status?: 'draft' | 'active';
      } = {};
      if (input.name !== undefined) dbPatch.name = input.name;
      if (input.slug !== undefined) dbPatch.slug = input.slug;
      if (input.status !== undefined) dbPatch.status = input.status;

      let row = existing;
      if (Object.keys(dbPatch).length > 0) {
        try {
          const updated = await workflowRepo.updateById(id, dbPatch);
          if (!updated) {
            throw new ServiceError(404, 'Workflow not found');
          }
          row = updated;
        } catch (err) {
          if (isPgUniqueViolation(err)) {
            throw new ServiceError(409, 'Slug already exists');
          }
          throw err;
        }
      }

      if (input.code !== undefined) {
        try {
          await codeStorage.writeCode(id, input.code);
        } catch {
          throw new ServiceError(500, 'Failed to update workflow code');
        }
      }

      return row;
    },

    deleteWorkflow: async (id: string) => {
      const existing = await workflowRepo.findById(id);
      if (!existing) {
        throw new ServiceError(404, 'Workflow not found');
      }
      await workflowRepo.deleteById(id);
      await codeStorage.deleteCode(id).catch(() => {});
    },
  };
}
