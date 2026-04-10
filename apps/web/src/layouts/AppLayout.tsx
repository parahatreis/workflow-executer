import { useQuery } from '@tanstack/react-query';
import { Link, Outlet } from 'react-router-dom';
import { api } from '../lib/api';
import { useCurrentUserId } from '../hooks/useCurrentUserId';

export function AppLayout() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: async () => {
      const { data } = await api.get<{ ok: boolean; database: string }>('/health');
      return data;
    },
  });

  const { userId, users, setUserId, envLocksUser, usersQuery } = useCurrentUserId();

  const currentEmail = users.find((u) => u.id === userId)?.email;

  return (
    <div className="min-h-screen bg-gray-50 font-sans text-gray-900">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div className="flex flex-wrap items-center gap-6">
            <Link
              to="/"
              className="text-lg font-semibold text-gray-900 focus-visible:rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Trellis
            </Link>
            <Link
              to="/workflows/new"
              className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Add workflow
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600">
            <span
              className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700"
              data-state={health.status}
            >
              API{' '}
              {health.isLoading
                ? '…'
                : health.data?.ok && health.data.database === 'up'
                  ? 'ok'
                  : 'down'}
            </span>
            {userId ? (
              <span className="hidden text-xs text-gray-500 sm:inline" title={userId}>
                {currentEmail ?? `User ${userId.slice(0, 8)}…`}
              </span>
            ) : null}
            {!envLocksUser && users.length > 0 ? (
              <label className="flex items-center gap-2 text-sm">
                <span className="text-gray-500">Act as</span>
                <select
                  value={userId ?? ''}
                  onChange={(e) => setUserId(e.target.value)}
                  className="rounded-md border border-gray-300 bg-white px-2 py-1 text-gray-900 shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  aria-label="Select current user"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.email}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {envLocksUser && usersQuery.isLoading ? (
              <span className="text-xs text-gray-400">…</span>
            ) : null}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
