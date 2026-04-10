import { eq } from 'drizzle-orm';
import { workflowRuns } from 'shared/db';
import type { AppDatabase } from '../db.js';

export function createWorkflowRunRepository(db: AppDatabase) {
  return {
    insertPending: async (workflowId: string) => {
      const [row] = await db
        .insert(workflowRuns)
        .values({ workflowId, status: 'pending' })
        .returning();
      if (!row) {
        throw new Error('Insert workflow_run returned no row');
      }
      return row;
    },

    updateResult: async (
      id: string,
      patch: {
        status: 'success' | 'error';
        result?: unknown;
        error?: string | null;
      }
    ) => {
      const [row] = await db
        .update(workflowRuns)
        .set({
          status: patch.status,
          result: patch.result ?? null,
          error: patch.error ?? null,
        })
        .where(eq(workflowRuns.id, id))
        .returning();
      return row ?? null;
    },
  };
}
