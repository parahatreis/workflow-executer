import type { z } from 'zod';
import {
  createUserRequestSchema,
  userRowSchema,
  usersListResponseSchema,
} from './schemas/users.js';
import {
  createWorkflowRequestSchema,
  listWorkflowsQuerySchema,
  workflowRowSchema,
  workflowsListResponseSchema,
} from './schemas/workflows.js';

export type CreateUserRequest = z.infer<typeof createUserRequestSchema>;
export type UserRow = z.infer<typeof userRowSchema>;
export type UsersListResponse = z.infer<typeof usersListResponseSchema>;

export type CreateWorkflowRequest = z.infer<typeof createWorkflowRequestSchema>;
export type ListWorkflowsQuery = z.infer<typeof listWorkflowsQuerySchema>;
export type WorkflowRow = z.infer<typeof workflowRowSchema>;
export type WorkflowsListResponse = z.infer<typeof workflowsListResponseSchema>;
