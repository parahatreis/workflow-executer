/**
 * CommonJS config so drizzle-kit does not hit ESM `require is not defined` when loading TS/ESM config.
 * Schema lives in `packages/shared`. Load `DATABASE_URL` via `dotenv -e ../../.env` in npm scripts.
 */
module.exports = {
  schema: '../../packages/shared/src/db/schema/tables.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? '',
  },
};
