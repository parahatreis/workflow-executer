import type { z } from 'zod';
import {
  createUserRequestSchema,
  userRowSchema,
  usersListResponseSchema,
} from './schemas/users.js';
import {
  createWorkflowRequestSchema,
  invokePayloadSchema,
  invokeWorkflowResponseSchema,
  listWorkflowsQuerySchema,
  updateWorkflowRequestSchema,
  workflowCodeResponseSchema,
  workflowRunInputEnvelopeSchema,
  workflowRunRowSchema,
  workflowRowWithInvokeUrlSchema,
  workflowRowSchema,
  workflowRunsListResponseSchema,
  workflowsListResponseSchema,
} from './schemas/workflows.js';

export type CreateUserRequest = z.infer<typeof createUserRequestSchema>;
export type UserRow = z.infer<typeof userRowSchema>;
export type UsersListResponse = z.infer<typeof usersListResponseSchema>;

export type CreateWorkflowRequest = z.infer<typeof createWorkflowRequestSchema>;
export type UpdateWorkflowRequest = z.infer<typeof updateWorkflowRequestSchema>;
export type ListWorkflowsQuery = z.infer<typeof listWorkflowsQuerySchema>;
export type WorkflowRow = z.infer<typeof workflowRowSchema>;
export type WorkflowsListResponse = z.infer<typeof workflowsListResponseSchema>;
export type WorkflowCodeResponse = z.infer<typeof workflowCodeResponseSchema>;
/** POST /w/:slug/invoke JSON body (payload only). */
export type InvokePayload = z.infer<typeof invokePayloadSchema>;
export type WorkflowRunInput = z.infer<typeof workflowRunInputEnvelopeSchema>;
export type InvokeWorkflowResponse = z.infer<typeof invokeWorkflowResponseSchema>;
export type WorkflowRowWithInvokeUrl = z.infer<typeof workflowRowWithInvokeUrlSchema>;
export type WorkflowRunRow = z.infer<typeof workflowRunRowSchema>;
export type WorkflowRunsListResponse = z.infer<typeof workflowRunsListResponseSchema>;
