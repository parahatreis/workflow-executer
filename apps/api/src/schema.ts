/**
 * Drizzle schema — add users/workflows in Phase 2.
 * File exists so drizzle-kit has a schema entry point.
 */
import { pgTable, serial } from 'drizzle-orm/pg-core';

export const _schemaBootstrap = pgTable('_schema_bootstrap', {
  id: serial('id').primaryKey(),
});
