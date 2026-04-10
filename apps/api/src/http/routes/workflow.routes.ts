import type { FastifyInstance } from 'fastify';
import { createWorkflowController } from '../controllers/workflow.controller.js';

export async function registerWorkflowRoutes(
  app: FastifyInstance,
  controller: ReturnType<typeof createWorkflowController>
) {
  app.get('/workflows', controller.list);
  app.post('/workflows', controller.create);
  app.get('/workflows/:id/code', controller.getCode);
  app.get('/workflows/:id/runs', controller.listRuns);
  app.patch('/workflows/:id', controller.patch);
  app.delete('/workflows/:id', controller.remove);
  app.get('/workflows/:id', controller.getById);
}
