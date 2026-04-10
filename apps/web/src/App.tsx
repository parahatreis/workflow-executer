import Editor from '@monaco-editor/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import {
  usersListResponseSchema,
  workflowCodeResponseSchema,
  workflowRowSchema,
} from 'shared';
import { useAppStore } from './store/useAppStore';
import { api } from './lib/api';
import './App.css';

const defaultWorkflow = `// Workflow code\nexport async function run() {\n  return { ok: true };\n}\n`;

function App() {
  const queryClient = useQueryClient();
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);

  const [workflowId, setWorkflowId] = useState<string | null>(null);
  const [code, setCode] = useState(defaultWorkflow);
  const [workflowName, setWorkflowName] = useState('My workflow');
  const [workflowSlug, setWorkflowSlug] = useState(
    () => `wf-${Date.now().toString(36)}`
  );

  const ignoreNextRemoteCodeSync = useRef(false);
  const wasCreateRef = useRef(false);

  const health = useQuery({
    queryKey: ['health'],
    queryFn: async () => {
      const { data } = await api.get<{ ok: boolean; database: string }>('/health');
      return data;
    },
  });

  const users = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const { data } = await api.get('/users');
      return usersListResponseSchema.parse(data);
    },
  });

  const remoteCode = useQuery({
    queryKey: ['workflow-code', workflowId],
    queryFn: async () => {
      const { data } = await api.get(`/workflows/${workflowId}/code`);
      return workflowCodeResponseSchema.parse(data);
    },
    enabled: Boolean(workflowId),
    staleTime: Infinity,
  });

  // Hydrate the editor from GET /workflows/:id/code when switching workflows or after reload.
  useEffect(() => {
    if (!workflowId || !remoteCode.isSuccess) return;
    if (ignoreNextRemoteCodeSync.current) {
      ignoreNextRemoteCodeSync.current = false;
      return;
    }
    const next = remoteCode.data.code;
    if (next !== undefined) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sync server snapshot into local editor state
      setCode(next);
    }
  }, [workflowId, remoteCode.isSuccess, remoteCode.data?.code]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const firstUser = users.data?.users[0];
      if (!firstUser) {
        throw new Error('No users — run seed or create a user first.');
      }
      wasCreateRef.current = !workflowId;
      if (workflowId) {
        const { data } = await api.patch(`/workflows/${workflowId}`, { code });
        return workflowRowSchema.parse(data);
      }
      const { data } = await api.post('/workflows', {
        userId: firstUser.id,
        name: workflowName,
        slug: workflowSlug,
        code,
      });
      return workflowRowSchema.parse(data);
    },
    onSuccess: (row) => {
      if (wasCreateRef.current) {
        ignoreNextRemoteCodeSync.current = true;
      }
      setWorkflowId(row.id);
      void queryClient.invalidateQueries({ queryKey: ['workflows'] });
    },
  });

  return (
    <div className="app" data-theme={theme}>
      <header className="app-header">
        <h1>Trellis</h1>
        <div className="header-actions">
          <span className="health-pill" data-state={health.status}>
            API:{' '}
            {health.isLoading
              ? '…'
              : health.data?.ok && health.data.database === 'up'
                ? 'ok'
                : 'down'}
          </span>
          <span className="health-pill" data-state={users.status}>
            Users:{' '}
            {users.isLoading
              ? '…'
              : users.isError
                ? '—'
                : (users.data?.users.length ?? 0)}
          </span>
          <button type="button" onClick={toggleTheme}>
            Theme: {theme}
          </button>
        </div>
      </header>

      <main className="app-main">
        <section className="editor-panel">
          <p className="hint">
            Save persists the workflow row and writes{' '}
            <code>{'<workflow_id>.js'}</code> on the API host. First save creates;
            later saves update.
          </p>

          <div className="workflow-toolbar">
            <label className="field">
              <span>Name</span>
              <input
                type="text"
                value={workflowName}
                onChange={(e) => setWorkflowName(e.target.value)}
                disabled={Boolean(workflowId)}
              />
            </label>
            <label className="field">
              <span>Slug</span>
              <input
                type="text"
                value={workflowSlug}
                onChange={(e) => setWorkflowSlug(e.target.value)}
                disabled={Boolean(workflowId)}
              />
            </label>
            <span className="workflow-id">
              {workflowId ? `id: ${workflowId}` : 'new workflow'}
            </span>
            <button
              type="button"
              className="primary"
              disabled={
                saveMutation.isPending ||
                users.isLoading ||
                !users.data?.users.length
              }
              onClick={() => saveMutation.mutate()}
            >
              {saveMutation.isPending ? 'Saving…' : 'Save'}
            </button>
            <button
              type="button"
              onClick={() => {
                setWorkflowId(null);
                setCode(defaultWorkflow);
                setWorkflowName('My workflow');
                setWorkflowSlug(`wf-${Date.now().toString(36)}`);
              }}
            >
              New
            </button>
          </div>

          {saveMutation.isError && (
            <p className="error" role="alert">
              {saveMutation.error instanceof Error
                ? saveMutation.error.message
                : 'Save failed'}
            </p>
          )}

          <div className="editor-wrap">
            <Editor
              height="min(60vh, 520px)"
              defaultLanguage="javascript"
              theme={theme === 'dark' ? 'vs-dark' : 'light'}
              value={code}
              onChange={(v) => setCode(v ?? '')}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                scrollBeyondLastLine: false,
              }}
            />
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
