import type { FastifyInstance } from 'fastify';
import { createInvokeController } from '../controllers/invoke.controller.js';

export async function registerInvokeRoutes(
  app: FastifyInstance,
  controller: ReturnType<typeof createInvokeController>
) {
  app.post('/w/:slug/invoke', controller.invoke);
}
