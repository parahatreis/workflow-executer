import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import { loadEnv } from './env.js';
import { createDb, checkDatabase } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const env = loadEnv();
const db = createDb(env.DATABASE_URL);

const app = Fastify({ logger: true });

await app.register(cors, {
  // Phase 2+: restrict `origin` to deployed web app URL(s).
  origin: true,
});

app.get('/health', async (_request, reply) => {
  const result = await checkDatabase(db);
  if (result.ok) {
    return reply.send({ ok: true, database: 'up' });
  }
  return reply.status(503).send({
    ok: false,
    database: 'down',
    error: result.error,
  });
});

const address = await app.listen({ port: env.API_PORT, host: '0.0.0.0' });
app.log.info(`API listening at ${address}`);
