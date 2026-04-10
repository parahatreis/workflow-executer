import Editor from '@monaco-editor/react';
import { useQuery } from '@tanstack/react-query';
import { usersListResponseSchema } from 'shared';
import { useAppStore } from './store/useAppStore';
import { api } from './lib/api';
import './App.css';

const defaultWorkflow = `// Workflow code (Phase 3)\nexport async function run() {\n  return { ok: true };\n}\n`;

function App() {
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);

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
            Code editor placeholder — workflow save arrives in Phase 3.
          </p>
          <div className="editor-wrap">
            <Editor
              height="min(60vh, 520px)"
              defaultLanguage="javascript"
              theme={theme === 'dark' ? 'vs-dark' : 'light'}
              defaultValue={defaultWorkflow}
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
