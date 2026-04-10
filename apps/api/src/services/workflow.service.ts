import type { CreateWorkflowRequest } from 'shared';
import { ServiceError } from '../errors.js';
import type { createUserRepository } from '../repositories/user.repository.js';
import type { createWorkflowRepository } from '../repositories/workflow.repository.js';

function isPgUniqueViolation(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('unique') || msg.includes('duplicate');
}

function isPgForeignKeyViolation(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('foreign key') || msg.includes('violates');
}

export function createWorkflowService(
  workflowRepo: ReturnType<typeof createWorkflowRepository>,
  userRepo: ReturnType<typeof createUserRepository>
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

    createWorkflow: async (input: CreateWorkflowRequest) => {
      const owner = await userRepo.findById(input.userId);
      if (!owner) {
        throw new ServiceError(400, 'Invalid userId');
      }
      try {
        return await workflowRepo.insert({
          userId: input.userId,
          name: input.name,
          slug: input.slug,
          status: input.status ?? 'draft',
        });
      } catch (err) {
        if (isPgUniqueViolation(err)) {
          throw new ServiceError(409, 'Slug already exists for this user');
        }
        if (isPgForeignKeyViolation(err)) {
          throw new ServiceError(400, 'Invalid userId');
        }
        throw err;
      }
    },
  };
}
