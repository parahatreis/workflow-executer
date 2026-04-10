import { z } from 'zod';
import { uuidSchema, workflowSlugSchema } from './common.js';

/** POST /workflows — `code` is workflow JavaScript source (UTF-8; max bytes enforced server-side). */
export const createWorkflowRequestSchema = z.object({
  userId: uuidSchema,
  name: z.string().min(1),
  slug: workflowSlugSchema,
  status: z.enum(['draft', 'active']).optional(),
  code: z.string().min(1),
});

/** PATCH /workflows/:id — at least one field. */
export const updateWorkflowRequestSchema = z
  .object({
    name: z.string().min(1).optional(),
    slug: workflowSlugSchema.optional(),
    status: z.enum(['draft', 'active']).optional(),
    code: z.string().optional(),
  })
  .refine(
    (o) =>
      o.name !== undefined ||
      o.slug !== undefined ||
      o.status !== undefined ||
      o.code !== undefined,
    { message: 'At least one of name, slug, status, code is required' }
  );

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

/** GET /workflows/:id/code */
export const workflowCodeResponseSchema = z.object({
  code: z.string(),
});
