import { z } from 'zod';

export const uuidSchema = z.string().uuid();

/** URL-safe workflow slug segment for the generated Workflow API. */
export const workflowSlugSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message:
      'Slug must be URL-safe: lowercase letters, numbers, hyphens (e.g. my-workflow)',
  });
