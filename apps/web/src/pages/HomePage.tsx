import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { workflowsListResponseSchema } from 'shared';
import { api, formatApiError } from '../lib/api';
import { ErrorBanner } from '../components/ErrorBanner';
import { useCurrentUserId } from '../hooks/useCurrentUserId';

function WorkflowListSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="h-36 animate-pulse rounded-xl bg-gray-200"
          aria-hidden
        />
      ))}
    </div>
  );
}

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
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded bg-gray-200" />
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
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        <p className="font-medium">No users found</p>
        <p className="mt-2 text-amber-800">
          Run the seed script:{' '}
          <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-xs">
            yarn workspace api db:seed
          </code>
        </p>
      </div>
    );
  }

  if (!userId) {
    return (
      <p className="text-sm text-gray-600">
        Select a user or set a default in the environment.
      </p>
    );
  }

  if (listQuery.isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="h-8 w-48 animate-pulse rounded bg-gray-200" />
          <div className="h-10 w-32 animate-pulse rounded-lg bg-gray-200" />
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
          className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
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
      <div className="flex flex-col items-center justify-center gap-6 rounded-xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center">
        <div className="rounded-full bg-gray-100 p-4 text-gray-400" aria-hidden>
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
          <p className="text-sm font-medium text-gray-900">
            You haven&apos;t created any workflows yet
          </p>
          <p className="max-w-sm text-sm text-gray-600">
            Workflows are JavaScript modules stored on the server. Create one to
            get started.
          </p>
        </div>
        <Link
          to="/workflows/new"
          className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Add workflow
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold text-gray-900">Your workflows</h1>
        <Link
          to="/workflows/new"
          className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Add workflow
        </Link>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {workflows.map((w) => (
          <li key={w.id}>
            <Link
              to={`/workflows/${w.id}`}
              className="block rounded-xl border border-gray-200 bg-white p-6 shadow-sm transition hover:border-indigo-200 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              <h2 className="font-medium text-gray-900">{w.name}</h2>
              <p className="mt-1 font-mono text-sm text-gray-500">{w.slug}</p>
              <p className="mt-3 text-xs font-medium uppercase tracking-wide text-gray-400">
                {w.status}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
