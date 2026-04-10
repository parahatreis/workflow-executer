import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  createWorkflowRequestSchema,
  listWorkflowsQuerySchema,
  updateWorkflowRequestSchema,
  uuidSchema,
} from 'shared';
import { ServiceError } from '../../errors.js';
import { createWorkflowService } from '../../services/workflow.service.js';

function serviceErrorPayload(err: ServiceError) {
  return {
    error: err.message,
    ...(err.body ?? {}),
  };
}

type WorkflowControllerOpts = {
  buildInvokeUrl: (request: FastifyRequest, slug: string) => string;
};

export function createWorkflowController(
  workflowService: ReturnType<typeof createWorkflowService>,
  opts: WorkflowControllerOpts
) {
  const { buildInvokeUrl } = opts;
  return {
    list: async (request: FastifyRequest, reply: FastifyReply) => {
      const parsed = listWorkflowsQuerySchema.safeParse(
        request.query as Record<string, unknown>
      );
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.flatten(),
        });
      }
      const { userId } = parsed.data;
      const rows = await workflowService.listWorkflows(userId);
      return reply.send({ workflows: rows });
    },

    create: async (request: FastifyRequest, reply: FastifyReply) => {
      const parsed = createWorkflowRequestSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.flatten(),
        });
      }
      try {
        const row = await workflowService.createWorkflow(parsed.data);
        const invokeUrl = buildInvokeUrl(request, row.slug);
        return reply.status(201).send({ ...row, invokeUrl });
      } catch (err) {
        if (err instanceof ServiceError) {
          return reply.status(err.statusCode).send(serviceErrorPayload(err));
        }
        throw err;
      }
    },

    patch: async (request: FastifyRequest, reply: FastifyReply) => {
      const params = request.params as { id: string };
      const id = uuidSchema.safeParse(params.id);
      if (!id.success) {
        return reply.status(400).send({ error: 'Invalid workflow id' });
      }
      const parsed = updateWorkflowRequestSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.flatten(),
        });
      }
      try {
        const row = await workflowService.updateWorkflow(id.data, parsed.data);
        const invokeUrl = buildInvokeUrl(request, row.slug);
        return reply.send({ ...row, invokeUrl });
      } catch (err) {
        if (err instanceof ServiceError) {
          return reply.status(err.statusCode).send(serviceErrorPayload(err));
        }
        throw err;
      }
    },

    getCode: async (request: FastifyRequest, reply: FastifyReply) => {
      const params = request.params as { id: string };
      const id = uuidSchema.safeParse(params.id);
      if (!id.success) {
        return reply.status(400).send({ error: 'Invalid workflow id' });
      }
      try {
        const payload = await workflowService.getWorkflowCode(id.data);
        return reply.send(payload);
      } catch (err) {
        if (err instanceof ServiceError) {
          return reply.status(err.statusCode).send(serviceErrorPayload(err));
        }
        throw err;
      }
    },

    listRuns: async (request: FastifyRequest, reply: FastifyReply) => {
      const params = request.params as { id: string };
      const id = uuidSchema.safeParse(params.id);
      if (!id.success) {
        return reply.status(400).send({ error: 'Invalid workflow id' });
      }
      try {
        const runs = await workflowService.listWorkflowRuns(id.data);
        return reply.send({ runs });
      } catch (err) {
        if (err instanceof ServiceError) {
          return reply.status(err.statusCode).send(serviceErrorPayload(err));
        }
        throw err;
      }
    },

    getById: async (request: FastifyRequest, reply: FastifyReply) => {
      const params = request.params as { id: string };
      const id = uuidSchema.safeParse(params.id);
      if (!id.success) {
        return reply.status(400).send({ error: 'Invalid workflow id' });
      }
      try {
        const row = await workflowService.getWorkflowById(id.data);
        const invokeUrl = buildInvokeUrl(request, row.slug);
        return reply.send({ ...row, invokeUrl });
      } catch (err) {
        if (err instanceof ServiceError) {
          return reply.status(err.statusCode).send(serviceErrorPayload(err));
        }
        throw err;
      }
    },

    remove: async (request: FastifyRequest, reply: FastifyReply) => {
      const params = request.params as { id: string };
      const id = uuidSchema.safeParse(params.id);
      if (!id.success) {
        return reply.status(400).send({ error: 'Invalid workflow id' });
      }
      try {
        await workflowService.deleteWorkflow(id.data);
        return reply.status(204).send();
      } catch (err) {
        if (err instanceof ServiceError) {
          return reply.status(err.statusCode).send(serviceErrorPayload(err));
        }
        throw err;
      }
    },
  };
}
