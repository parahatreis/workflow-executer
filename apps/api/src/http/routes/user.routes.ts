import type { FastifyInstance } from 'fastify';
import { createUserController } from '../controllers/user.controller.js';

export async function registerUserRoutes(
  app: FastifyInstance,
  controller: ReturnType<typeof createUserController>
) {
  app.get('/users', controller.list);
  app.post('/users', controller.create);
  app.get('/users/:id', controller.getById);
}
