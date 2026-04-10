import type { CreateUserRequest } from 'shared';
import { ServiceError } from '../errors.js';
import type { createUserRepository } from '../repositories/user.repository.js';

function isPgUniqueViolation(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('unique') || msg.includes('duplicate');
}

export function createUserService(
  repo: ReturnType<typeof createUserRepository>
) {
  return {
    listUsers: () => repo.findAll(),

    getUserById: async (id: string) => {
      const row = await repo.findById(id);
      if (!row) {
        throw new ServiceError(404, 'User not found');
      }
      return row;
    },

    createUser: async (input: CreateUserRequest) => {
      try {
        return await repo.insert({
          email: input.email,
          fullName: input.fullName ?? null,
        });
      } catch (err) {
        if (isPgUniqueViolation(err)) {
          throw new ServiceError(409, 'Email already exists');
        }
        throw err;
      }
    },
  };
}
