import { z } from 'zod';
import { uuidSchema, workflowSlugSchema } from './common.js';

/** POST /workflows */
export const createWorkflowRequestSchema = z.object({
  userId: uuidSchema,
  name: z.string().min(1),
  slug: workflowSlugSchema,
  status: z.enum(['draft', 'active']).optional(),
});

/** GET /workflows?userId= */
export const listWorkflowsQuerySchema = z.object({
  userId: uuidSchema.optional(),
});

/** Workflow row as returned by the API (JSON dates as ISO strings). */
export const workflowRowSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  status: z.enum(['draft', 'active']),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const workflowsListResponseSchema = z.object({
  workflows: z.array(workflowRowSchema),
});
