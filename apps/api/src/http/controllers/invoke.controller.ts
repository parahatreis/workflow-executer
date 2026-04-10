import type { FastifyReply, FastifyRequest } from 'fastify';
import { invokePayloadSchema, workflowSlugSchema } from 'shared';
import { ServiceError } from '../../errors.js';
import { createInvokeWorkflowService } from '../../services/invokeWorkflow.service.js';

function serviceErrorPayload(err: ServiceError) {
  return {
    error: err.message,
    ...(err.body ?? {}),
  };
}

/** POST body is the payload object; non-objects (e.g. array) normalize to `{}`. */
function normalizeInvokePayload(body: unknown): Record<string, unknown> {
  if (body === null || body === undefined) {
    return {};
  }
  if (typeof body === 'object' && !Array.isArray(body)) {
    return body as Record<string, unknown>;
  }
  return {};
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

      const parsed = invokePayloadSchema.safeParse(
        normalizeInvokePayload(request.body)
      );
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.flatten(),
        });
      }

      const payload = parsed.data;
      try {
        const result = await invokeService.invokeWorkflow(slug.data, payload);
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
