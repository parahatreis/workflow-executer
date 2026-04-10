import type { FastifyReply, FastifyRequest } from 'fastify';
import { createUserRequestSchema, uuidSchema } from 'shared';
import { ServiceError } from '../../errors.js';
import { createUserService } from '../../services/user.service.js';

export function createUserController(
  userService: ReturnType<typeof createUserService>
) {
  return {
    list: async (_request: FastifyRequest, reply: FastifyReply) => {
      const users = await userService.listUsers();
      return reply.send({ users });
    },

    create: async (request: FastifyRequest, reply: FastifyReply) => {
      const parsed = createUserRequestSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.flatten(),
        });
      }
      try {
        const row = await userService.createUser(parsed.data);
        return reply.status(201).send(row);
      } catch (err) {
        if (err instanceof ServiceError) {
          return reply.status(err.statusCode).send({ error: err.message });
        }
        throw err;
      }
    },

    getById: async (request: FastifyRequest, reply: FastifyReply) => {
      const params = request.params as { id: string };
      const id = uuidSchema.safeParse(params.id);
      if (!id.success) {
        return reply.status(400).send({ error: 'Invalid user id' });
      }
      try {
        const row = await userService.getUserById(id.data);
        return reply.send(row);
      } catch (err) {
        if (err instanceof ServiceError) {
          return reply.status(err.statusCode).send({ error: err.message });
        }
        throw err;
      }
    },
  };
}
