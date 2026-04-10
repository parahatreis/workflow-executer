import { Link, Outlet } from 'react-router-dom';
import { useCurrentUserId } from '../hooks/useCurrentUserId';

function LogoMark() {
  return (
    <svg
      className="h-8 w-8 shrink-0 text-ink"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <path
        d="M16 2L28 9v14l-12 7-12-7V9l12-7z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AppLayout() {
  const { userId, users, setUserId, envLocksUser, usersQuery } = useCurrentUserId();

  const currentEmail = users.find((u) => u.id === userId)?.email;

  return (
    <div className="min-h-screen bg-background font-sans text-ink antialiased">
      <header className="border-b border-border bg-card shadow-[0_1px_0_rgb(0_0_0_/_0.03)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-5 sm:gap-8">
            <Link
              to="/"
              className="text-ink group flex items-center gap-2.5 focus-visible:rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <LogoMark />
              <span className="text-base font-semibold tracking-tight text-ink">Trellis</span>
            </Link>
            <Link
              to="/workflows/new"
              className="inline-flex items-center justify-center rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Add workflow
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            {userId ? (
              <span className="hidden max-w-[14rem] truncate text-xs text-muted sm:inline" title={userId}>
                {currentEmail ?? `User ${userId.slice(0, 8)}…`}
              </span>
            ) : null}
            {!envLocksUser && users.length > 0 ? (
              <label className="flex items-center gap-2 text-sm">
                <span className="text-muted">Act as</span>
                <select
                  value={userId ?? ''}
                  onChange={(e) => setUserId(e.target.value)}
                  className="rounded-xl border border-border bg-card px-3 py-1.5 text-sm text-ink shadow-sm transition focus-visible:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
              <span className="text-xs text-muted">…</span>
            ) : null}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
