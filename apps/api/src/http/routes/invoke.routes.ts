import type { FastifyInstance } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { createInvokeController } from '../controllers/invoke.controller.js';

export type InvokeRateLimitOpts = {
  trustProxy: boolean;
  max: number;
  timeWindowMs: number;
};

export async function registerInvokeRoutes(
  app: FastifyInstance,
  controller: ReturnType<typeof createInvokeController>,
  rateLimitOpts: InvokeRateLimitOpts
) {
  await app.register(rateLimit, {
    global: false,
    max: rateLimitOpts.max,
    timeWindow: rateLimitOpts.timeWindowMs,
    keyGenerator: (request) => {
      if (rateLimitOpts.trustProxy) {
        const xf = request.headers['x-forwarded-for'];
        if (typeof xf === 'string') {
          const first = xf.split(',')[0]?.trim();
          if (first) {
            return first;
          }
        }
      }
      return request.ip;
    },
    errorResponseBuilder: (_request, context) => ({
      statusCode: 429,
      error: 'Too many invoke requests',
      message: `Rate limit exceeded. Retry after ${context.after}.`,
    }),
  });

  app.post(
    '/w/:slug/invoke',
    { preHandler: app.rateLimit() },
    controller.invoke
  );
}
