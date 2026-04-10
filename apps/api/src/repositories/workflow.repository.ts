import { eq } from 'drizzle-orm';
import { workflows } from 'shared/db';
import type { AppDatabase } from '../db.js';

export function createWorkflowRepository(db: AppDatabase) {
  return {
    findAll: () => db.select().from(workflows),

    findAllByUserId: (userId: string) =>
      db.select().from(workflows).where(eq(workflows.userId, userId)),

    findById: async (id: string) => {
      const [row] = await db
        .select()
        .from(workflows)
        .where(eq(workflows.id, id))
        .limit(1);
      return row ?? null;
    },

    findBySlug: async (slug: string) => {
      const [row] = await db
        .select()
        .from(workflows)
        .where(eq(workflows.slug, slug))
        .limit(1);
      return row ?? null;
    },

    insert: async (values: {
      userId: string;
      name: string;
      slug: string;
      status: 'draft' | 'active';
    }) => {
      const [row] = await db.insert(workflows).values(values).returning();
      if (!row) {
        throw new Error('Insert returned no row');
      }
      return row;
    },

    updateById: async (
      id: string,
      partial: {
        name?: string;
        slug?: string;
        status?: 'draft' | 'active';
      }
    ) => {
      const [row] = await db
        .update(workflows)
        .set({ ...partial, updatedAt: new Date() })
        .where(eq(workflows.id, id))
        .returning();
      return row ?? null;
    },

    deleteById: async (id: string) => {
      await db.delete(workflows).where(eq(workflows.id, id));
    },
  };
}
