import { z } from 'zod';

/** POST /users */
export const createUserRequestSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(1).optional(),
});

/** Single user row as returned by the API (JSON dates as ISO strings). */
export const userRowSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  fullName: z.string().nullable(),
  createdAt: z.string(),
});

export const usersListResponseSchema = z.object({
  users: z.array(userRowSchema),
});
