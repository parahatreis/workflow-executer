import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Monorepo root (`trellis-fun-project/`), resolved from this file under `apps/api/src/lib/`. */
const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const MONOREPO_ROOT = path.resolve(__dirname, '../../../..');
