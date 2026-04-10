import fs from 'node:fs/promises';
import path from 'node:path';

export function createWorkflowCodeStorage(rootDir: string) {
  async function ensureDir(): Promise<void> {
    await fs.mkdir(rootDir, { recursive: true });
  }

  function filePath(workflowId: string): string {
    return path.join(rootDir, `${workflowId}.js`);
  }

  return {
    rootDir,

    async writeCode(workflowId: string, source: string): Promise<void> {
      await ensureDir();
      const target = filePath(workflowId);
      const tmp = `${target}.${process.pid}.tmp`;
      await fs.writeFile(tmp, source, 'utf8');
      await fs.rename(tmp, target);
    },

    async readCode(workflowId: string): Promise<string | null> {
      try {
        return await fs.readFile(filePath(workflowId), 'utf8');
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code;
        if (code === 'ENOENT') {
          return null;
        }
        throw err;
      }
    },

    async deleteCode(workflowId: string): Promise<void> {
      try {
        await fs.unlink(filePath(workflowId));
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code;
        if (code === 'ENOENT') {
          return;
        }
        throw err;
      }
    },
  };
}

export type WorkflowCodeStorage = ReturnType<typeof createWorkflowCodeStorage>;
