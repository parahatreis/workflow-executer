import type { FastifyReply, FastifyRequest } from 'fastify';
import { invokeWorkflowRequestSchema, workflowSlugSchema } from 'shared';
import { ServiceError } from '../../errors.js';
import { createInvokeWorkflowService } from '../../services/invokeWorkflow.service.js';

function serviceErrorPayload(err: ServiceError) {
  return {
    error: err.message,
    ...(err.body ?? {}),
  };
}

export function createInvokeController(
  invokeService: ReturnType<typeof createInvokeWorkflowService>
) {
  return {
    invoke: async (request: FastifyRequest, reply: FastifyReply) => {
      const params = request.params as { slug: string };
      const slug = workflowSlugSchema.safeParse(params.slug);
      if (!slug.success) {
        return reply.status(400).send({
          error: 'Invalid slug',
          details: slug.error.flatten(),
        });
      }

      const parsed = invokeWorkflowRequestSchema.safeParse(
        request.body ?? {}
      );
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.flatten(),
        });
      }

      const input = parsed.data.input;
      try {
        const result = await invokeService.invokeWorkflow(slug.data, input);
        return reply.send(result);
      } catch (err) {
        if (err instanceof ServiceError) {
          if (err.headers) {
            for (const [key, value] of Object.entries(err.headers)) {
              reply.header(key, value);
            }
          }
          return reply.status(err.statusCode).send(serviceErrorPayload(err));
        }
        throw err;
      }
    },
  };
}
