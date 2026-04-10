import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { eq, inArray } from 'drizzle-orm';
import { users, workflowRuns, workflows } from 'shared/db';
import { createDb } from './db.js';
import { loadEnv } from './env.js';
import { createWorkflowCodeStorage } from './lib/workflowCodeStorage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const SEED_EMAILS = [
  'alice@example.com',
  'bob@example.com',
  'carol@example.com',
] as const;

const SEED_SLUGS = [
  'hello-world',
  'active-sample',
  'bob-flow',
  'carol-flow',
] as const;

/** Fixed id so re-running seed does not duplicate the sample run row. */
const SEED_RUN_ID = '660e8400-e29b-41d4-a716-446655440001';

const CODE_STUB = `export async function run() {
  return { ok: true, seeded: true };
}
`;

async function main() {
  const env = loadEnv();
  const { db, pool } = createDb(env.DATABASE_URL);
  const codeStorage = createWorkflowCodeStorage(env.resolvedWorkflowCodeDir);

  try {
    await db
      .insert(users)
      .values([
        { email: SEED_EMAILS[0], fullName: 'Alice Example' },
        { email: SEED_EMAILS[1], fullName: 'Bob Example' },
        { email: SEED_EMAILS[2], fullName: 'Carol Example' },
      ])
      .onConflictDoNothing({ target: users.email });

    const seededUsers = await db
      .select()
      .from(users)
      .where(inArray(users.email, [...SEED_EMAILS]));

    if (seededUsers.length < SEED_EMAILS.length) {
      throw new Error(
        `Expected ${SEED_EMAILS.length} seed users, found ${seededUsers.length}`
      );
    }

    const byEmail = Object.fromEntries(
      seededUsers.map((u) => [u.email, u])
    ) as Record<(typeof SEED_EMAILS)[number], (typeof seededUsers)[0]>;

    const wfRows = [
      {
        userId: byEmail[SEED_EMAILS[0]].id,
        name: 'Hello workflow',
        slug: 'hello-world',
        status: 'draft' as const,
      },
      {
        userId: byEmail[SEED_EMAILS[0]].id,
        name: 'Active sample',
        slug: 'active-sample',
        status: 'active' as const,
      },
      {
        userId: byEmail[SEED_EMAILS[1]].id,
        name: 'Bob workflow',
        slug: 'bob-flow',
        status: 'draft' as const,
      },
      {
        userId: byEmail[SEED_EMAILS[2]].id,
        name: 'Carol workflow',
        slug: 'carol-flow',
        status: 'draft' as const,
      },
    ];

    for (const row of wfRows) {
      await db
        .insert(workflows)
        .values(row)
        .onConflictDoNothing({
          target: [workflows.userId, workflows.slug],
        });
    }

    const seededWfs = await db
      .select()
      .from(workflows)
      .where(inArray(workflows.slug, [...SEED_SLUGS]));

    for (const wf of seededWfs) {
      await codeStorage.writeCode(wf.id, CODE_STUB);
    }

    const [firstWf] = await db
      .select()
      .from(workflows)
      .where(eq(workflows.slug, 'hello-world'))
      .limit(1);

    if (firstWf) {
      await db
        .insert(workflowRuns)
        .values({
          id: SEED_RUN_ID,
          workflowId: firstWf.id,
          status: 'success',
          result: { message: 'seed run', ok: true },
          error: null,
        })
        .onConflictDoNothing({ target: workflowRuns.id });
    }

    console.log('Seed completed:', {
      users: seededUsers.length,
      workflows: wfRows.length,
      codeFiles: seededWfs.length,
    });
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
