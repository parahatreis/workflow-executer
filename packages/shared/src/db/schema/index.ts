export * from './tables.js';
export * from './relations.js';

import { users, workflowRuns, workflows } from './tables.js';
import {
  usersRelations,
  workflowRunsRelations,
  workflowsRelations,
} from './relations.js';

/** Tables + relations for `drizzle(client, { schema: dbSchema })`. */
export const dbSchema = {
  users,
  workflows,
  workflowRuns,
  usersRelations,
  workflowsRelations,
  workflowRunsRelations,
};
