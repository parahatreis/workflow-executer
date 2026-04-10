import { eq } from 'drizzle-orm';
import { users } from 'shared/db';
import type { AppDatabase } from '../db.js';

export function createUserRepository(db: AppDatabase) {
  return {
    findAll: () => db.select().from(users),

    findById: async (id: string) => {
      const [row] = await db
        .select()
        .from(users)
        .where(eq(users.id, id))
        .limit(1);
      return row ?? null;
    },

    insert: async (values: { email: string; fullName: string | null }) => {
      const [row] = await db.insert(users).values(values).returning();
      if (!row) {
        throw new Error('Insert returned no row');
      }
      return row;
    },
  };
}
