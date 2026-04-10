import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { workflowsListResponseSchema } from 'shared';
import { api, formatApiError } from '../lib/api';
import { ErrorBanner } from '../components/ErrorBanner';
import { useCurrentUserId } from '../hooks/useCurrentUserId';

function WorkflowListSkeleton() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="h-40 animate-pulse rounded-3xl bg-border/60"
          aria-hidden
        />
      ))}
    </div>
  );
}

const primaryCta =
  'inline-flex items-center justify-center rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

const secondaryBtn =
  'rounded-full border border-border-strong bg-card px-4 py-2 text-sm font-medium text-ink shadow-sm transition hover:bg-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export function HomePage() {
  const { userId, envLocksUser, usersQuery, needsUser } = useCurrentUserId();

  const listQuery = useQuery({
    queryKey: ['workflows', userId],
    queryFn: async () => {
      const { data } = await api.get('/workflows', {
        params: userId ? { userId } : undefined,
      });
      return workflowsListResponseSchema.parse(data);
    },
    enabled: Boolean(userId),
  });

  if (!envLocksUser && usersQuery.isLoading) {
    return (
      <div className="space-y-8">
        <div className="h-9 w-56 animate-pulse rounded-lg bg-border/80" />
        <WorkflowListSkeleton />
      </div>
    );
  }

  if (!envLocksUser && usersQuery.isError) {
    return (
      <ErrorBanner
        message={formatApiError(usersQuery.error)}
        onDismiss={undefined}
      />
    );
  }

  if (needsUser) {
    return (
      <div className="rounded-3xl border border-amber-200/80 bg-amber-50/90 p-4 text-sm text-amber-950 shadow-sm sm:p-6">
        <p className="font-medium">No users found</p>
        <p className="mt-2 text-amber-900/90">
          Run the seed script:{' '}
          <code className="rounded-md bg-white/80 px-1.5 py-0.5 font-mono text-xs text-amber-950">
            yarn workspace api db:seed
          </code>
        </p>
      </div>
    );
  }

  if (!userId) {
    return (
      <p className="text-sm text-muted-foreground">
        Select a user or set a default in the environment.
      </p>
    );
  }

  if (listQuery.isLoading) {
    return (
      <div className="space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="h-9 w-56 animate-pulse rounded-lg bg-border/80" />
          <div className="h-11 w-36 animate-pulse rounded-full bg-border/80" />
        </div>
        <WorkflowListSkeleton />
      </div>
    );
  }

  if (listQuery.isError) {
    return (
      <div className="space-y-4">
        <ErrorBanner message={formatApiError(listQuery.error)} />
        <button
          type="button"
          onClick={() => void listQuery.refetch()}
          className={secondaryBtn}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!listQuery.data) {
    return null;
  }

  const workflows = listQuery.data.workflows;

  if (workflows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-6 rounded-3xl border border-dashed border-border bg-card px-6 py-16 text-center shadow-sm">
        <div className="rounded-full bg-background p-4 text-muted" aria-hidden>
          <svg
            className="h-10 w-10"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
            />
          </svg>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium text-ink">
            You haven&apos;t created any workflows yet
          </p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Workflows are JavaScript modules stored on the server. Create one to
            get started.
          </p>
        </div>
        <Link to="/workflows/new" className={primaryCta}>
          Add workflow
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">
          Your <span className="text-accent">workflows</span>
        </h1>
        <Link to="/workflows/new" className={primaryCta}>
          Add workflow
        </Link>
      </div>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {workflows.map((w) => (
          <li key={w.id}>
            <Link
              to={`/workflows/${w.id}`}
              className="block rounded-3xl border border-border bg-card p-6 shadow-sm transition hover:border-accent/30 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <h2 className="font-medium text-ink">{w.name}</h2>
              <p className="mt-1 font-mono text-sm text-muted-foreground">{w.slug}</p>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">
                {w.status}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
