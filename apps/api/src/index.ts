import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import Fastify, { type FastifyRequest } from 'fastify';
import cors from '@fastify/cors';
import { loadEnv } from './env.js';
import { createDb, checkDatabase } from './db.js';
import { createWorkflowCodeStorage } from './lib/workflowCodeStorage.js';
import { createUserRepository } from './repositories/user.repository.js';
import { createWorkflowRepository } from './repositories/workflow.repository.js';
import { createWorkflowRunRepository } from './repositories/workflowRun.repository.js';
import { createUserService } from './services/user.service.js';
import { createWorkflowService } from './services/workflow.service.js';
import { createInvokeWorkflowService } from './services/invokeWorkflow.service.js';
import { createE2bInvokeGate } from './lib/e2bInvokeGate.js';
import { buildWorkflowInvokeUrl } from './lib/invokeUrl.js';
import { resolvePublicBaseUrl } from './lib/publicBaseUrl.js';
import { createUserController } from './http/controllers/user.controller.js';
import { createWorkflowController } from './http/controllers/workflow.controller.js';
import { createInvokeController } from './http/controllers/invoke.controller.js';
import { registerUserRoutes } from './http/routes/user.routes.js';
import { registerInvokeRoutes } from './http/routes/invoke.routes.js';
import { registerWorkflowRoutes } from './http/routes/workflow.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const env = loadEnv();
const { db } = createDb(env.DATABASE_URL);

const codeStorage = createWorkflowCodeStorage(env.resolvedWorkflowCodeDir);
const userRepo = createUserRepository(db);
const workflowRepo = createWorkflowRepository(db);
const workflowRunRepo = createWorkflowRunRepository(db);
const userService = createUserService(userRepo);
const workflowService = createWorkflowService(
  workflowRepo,
  userRepo,
  workflowRunRepo,
  codeStorage,
  env.MAX_WORKFLOW_CODE_BYTES,
  env.WORKFLOW_VALIDATE_TIMEOUT_MS
);
const e2bInvokeGate = createE2bInvokeGate({
  maxCreatesPerSecond: env.e2bEffectiveMaxCreatesPerSecond,
  maxConcurrent: env.e2bEffectiveMaxConcurrent,
});

const invokeWorkflowService = createInvokeWorkflowService(
  workflowRepo,
  workflowRunRepo,
  codeStorage,
  {
    e2bApiKey: env.E2B_API_KEY,
    e2bTemplateId: env.E2B_TEMPLATE_ID,
    invokeTimeoutMs: env.WORKFLOW_INVOKE_TIMEOUT_MS,
    e2bInvokeGate,
  }
);

function buildInvokeUrl(request: FastifyRequest, slug: string): string {
  const base = resolvePublicBaseUrl(request, env);
  return buildWorkflowInvokeUrl(base, slug, env.INVOKE_URL_PREFIX);
}

const userController = createUserController(userService);
const workflowController = createWorkflowController(workflowService, {
  buildInvokeUrl,
});
const invokeController = createInvokeController(invokeWorkflowService);

/** JSON body limit: max workflow code + room for other JSON fields. */
const bodyLimit = env.MAX_WORKFLOW_CODE_BYTES + 262_144;

const app = Fastify({ logger: true, bodyLimit });

await app.register(cors, {
  // Phase 2+: restrict `origin` to deployed web app URL(s).
  origin: true,
});

await registerUserRoutes(app, userController);
await registerInvokeRoutes(app, invokeController, {
  trustProxy: env.TRUST_PROXY,
  max: env.INVOKE_RATE_LIMIT_MAX,
  timeWindowMs: env.INVOKE_RATE_LIMIT_WINDOW_MS,
});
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
