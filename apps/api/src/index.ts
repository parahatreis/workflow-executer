import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import { loadEnv } from './env.js';
import { createDb, checkDatabase } from './db.js';
import { createWorkflowCodeStorage } from './lib/workflowCodeStorage.js';
import { createUserRepository } from './repositories/user.repository.js';
import { createWorkflowRepository } from './repositories/workflow.repository.js';
import { createUserService } from './services/user.service.js';
import { createWorkflowService } from './services/workflow.service.js';
import { createUserController } from './http/controllers/user.controller.js';
import { createWorkflowController } from './http/controllers/workflow.controller.js';
import { registerUserRoutes } from './http/routes/user.routes.js';
import { registerWorkflowRoutes } from './http/routes/workflow.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const env = loadEnv();
const { db } = createDb(env.DATABASE_URL);

const codeStorage = createWorkflowCodeStorage(env.resolvedWorkflowCodeDir);
const userRepo = createUserRepository(db);
const workflowRepo = createWorkflowRepository(db);
const userService = createUserService(userRepo);
const workflowService = createWorkflowService(
  workflowRepo,
  userRepo,
  codeStorage,
  env.MAX_WORKFLOW_CODE_BYTES,
  env.WORKFLOW_VALIDATE_TIMEOUT_MS
);
const userController = createUserController(userService);
const workflowController = createWorkflowController(workflowService);

/** JSON body limit: max workflow code + room for other JSON fields. */
const bodyLimit = env.MAX_WORKFLOW_CODE_BYTES + 262_144;

const app = Fastify({ logger: true, bodyLimit });

await app.register(cors, {
  // Phase 2+: restrict `origin` to deployed web app URL(s).
  origin: true,
});

await registerUserRoutes(app, userController);
await registerWorkflowRoutes(app, workflowController);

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
