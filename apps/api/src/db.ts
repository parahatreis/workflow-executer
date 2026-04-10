import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { dbSchema } from 'shared/db';

export type AppDatabase = NodePgDatabase<typeof dbSchema>;

export function createPool(connectionString: string): pg.Pool {
  return new pg.Pool({ connectionString, max: 10 });
}

export function createDbFromPool(pool: pg.Pool): AppDatabase {
  return drizzle(pool, { schema: dbSchema });
}

export function createDb(connectionString: string): {
  db: AppDatabase;
  pool: pg.Pool;
} {
  const pool = createPool(connectionString);
  const db = createDbFromPool(pool);
  return { db, pool };
}

export async function checkDatabase(
  db: AppDatabase
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await db.execute(sql`SELECT 1`);
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown database error';
    return { ok: false, error: message };
  }
}
