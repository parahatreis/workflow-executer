import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  workflowCodeResponseSchema,
  workflowRowWithInvokeUrlSchema,
  workflowRunsListResponseSchema,
} from 'shared';
import { api, formatApiError } from '../lib/api';
import { ConfirmModal } from '../components/ConfirmModal';
import { ErrorBanner } from '../components/ErrorBanner';

function DetailSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-64 animate-pulse rounded bg-gray-200" />
      <div className="h-40 animate-pulse rounded-xl bg-gray-200" />
    </div>
  );
}

export function WorkflowDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);

  const wf = useQuery({
    queryKey: ['workflow', id],
    queryFn: async () => {
      const { data } = await api.get(`/workflows/${id}`);
      return workflowRowWithInvokeUrlSchema.parse(data);
    },
    enabled: Boolean(id),
  });

  const codeQ = useQuery({
    queryKey: ['workflow-code', id],
    queryFn: async () => {
      const { data } = await api.get(`/workflows/${id}/code`);
      return workflowCodeResponseSchema.parse(data);
    },
    enabled: Boolean(id),
  });

  const runsQ = useQuery({
    queryKey: ['workflow-runs', id],
    queryFn: async () => {
      const { data } = await api.get(`/workflows/${id}/runs`);
      return workflowRunsListResponseSchema.parse(data);
    },
    enabled: Boolean(id),
  });

  const delMutation = useMutation({
    mutationFn: async () => {
      await api.delete(`/workflows/${id}`);
    },
    onSuccess: () => {
      setConfirmDeleteOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['workflows'] });
      void queryClient.removeQueries({ queryKey: ['workflow', id] });
      void queryClient.removeQueries({ queryKey: ['workflow-code', id] });
      void queryClient.removeQueries({ queryKey: ['workflow-runs', id] });
      navigate('/');
    },
  });

  if (!id) return <Navigate to="/" replace />;

  if (wf.isLoading || codeQ.isLoading) return <DetailSkeleton />;

  if (wf.isError) {
    return <ErrorBanner message={formatApiError(wf.error)} />;
  }

  const row = wf.data;
  if (!row) {
    return null;
  }

  return (
    <div className="space-y-6">
      <ConfirmModal
        open={confirmDeleteOpen}
        title="Delete workflow?"
        description={`“${row.name}” will be removed permanently. This cannot be undone.`}
        confirmLabel="Delete workflow"
        cancelLabel="Cancel"
        danger
        pending={delMutation.isPending}
        error={
          delMutation.isError ? formatApiError(delMutation.error) : null
        }
        onConfirm={() => delMutation.mutate()}
        onClose={() => {
          if (!delMutation.isPending) {
            setConfirmDeleteOpen(false);
            delMutation.reset();
          }
        }}
      />

      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/"
          className="text-sm font-medium text-indigo-600 hover:text-indigo-800 focus-visible:rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          ← Workflows
        </Link>
      </div>

      {row.invokeUrl ? (
        <section className="rounded-xl border border-indigo-100 bg-indigo-50/80 p-4 text-sm text-indigo-950">
          <h2 className="font-medium text-indigo-900">Trigger API</h2>
          <p className="mt-1 text-indigo-800/90">
            <code className="rounded bg-white/80 px-1 py-0.5 text-xs">POST</code>{' '}
            the URL below with a JSON body. The body is the{' '}
            <strong>payload</strong> only (any JSON object; omit or use{' '}
            <code className="rounded bg-white/80 px-1 py-0.5 text-xs">{}</code>{' '}
            for an empty payload). Invoke succeeds only when status is{' '}
            <strong>active</strong> (draft returns 409).
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="max-w-full break-all rounded border border-indigo-200 bg-white px-2 py-1.5 text-xs text-gray-900">
              {row.invokeUrl}
            </code>
            <button
              type="button"
              className="shrink-0 rounded border border-indigo-300 bg-white px-2 py-1 text-xs font-medium text-indigo-800 hover:bg-indigo-50"
              onClick={() => void navigator.clipboard.writeText(row.invokeUrl!)}
            >
              Copy
            </button>
          </div>
          <div className="mt-4 border-t border-indigo-200/80 pt-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-indigo-900/90">
              run(input) envelope
            </h3>
            <p className="mt-1 text-indigo-800/90">
              Your exported <code className="rounded bg-white/80 px-1 py-0.5 text-xs">run</code>{' '}
              receives a single argument: a versioned object built by the server (not the raw POST
              body):
            </p>
            <ul className="mt-2 list-inside list-disc space-y-1 text-indigo-800/90">
              <li>
                <code className="rounded bg-white/80 px-1 py-0.5 text-xs">schemaVersion</code> —{' '}
                <code className="text-xs">1</code> (forward compatibility)
              </li>
              <li>
                <code className="rounded bg-white/80 px-1 py-0.5 text-xs">payload</code> — your POST
                JSON object (default <code className="text-xs">{}</code>)
              </li>
              <li>
                <code className="rounded bg-white/80 px-1 py-0.5 text-xs">triggeredAt</code> — ISO
                8601 timestamp when the run was started
              </li>
              <li>
                <code className="rounded bg-white/80 px-1 py-0.5 text-xs">workflowId</code> — this
                workflow&apos;s id
              </li>
              <li>
                <code className="rounded bg-white/80 px-1 py-0.5 text-xs">invocationId</code> — this
                run&apos;s id (same as the invoke response <code className="text-xs">runId</code>)
              </li>
            </ul>
          </div>
        </section>
      ) : null}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">{row.name}</h1>
          <p className="mt-1 font-mono text-sm text-gray-600">{row.slug}</p>
          <p className="mt-2 text-xs font-medium uppercase tracking-wide text-gray-400">
            {row.status}
          </p>
          <p className="mt-2 text-xs text-gray-500">
            Updated {new Date(row.updatedAt).toLocaleString()}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to={`/workflows/${id}/edit`}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Edit
          </Link>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 shadow-sm hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            aria-haspopup="dialog"
            aria-expanded={confirmDeleteOpen}
          >
            Delete
          </button>
        </div>
      </div>

      {codeQ.isError ? (
        <ErrorBanner message={formatApiError(codeQ.error)} />
      ) : (
        <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-medium uppercase tracking-wide text-gray-500">
            Code preview
          </h2>
          <pre className="mt-3 max-h-80 overflow-auto rounded-lg bg-gray-50 p-4 text-xs text-gray-800">
            {codeQ.data?.code ?? ''}
          </pre>
        </section>
      )}

      <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-medium uppercase tracking-wide text-gray-500">
          Invoke logs
        </h2>
        {runsQ.isLoading ? (
          <p className="mt-3 text-sm text-gray-500">Loading runs…</p>
        ) : runsQ.isError ? (
          <p className="mt-3 text-sm text-red-600">
            {formatApiError(runsQ.error)}
          </p>
        ) : runsQ.data && runsQ.data.runs.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">No invocations yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full text-left text-sm text-gray-800">
              <thead>
                <tr className="border-b border-gray-200 text-xs font-medium uppercase tracking-wide text-gray-500">
                  <th className="py-2 pr-4">Time</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Error</th>
                  <th className="py-2">Result</th>
                </tr>
              </thead>
              <tbody>
                {runsQ.data?.runs.map((run) => (
                  <tr key={run.id} className="border-b border-gray-100 align-top">
                    <td className="py-2 pr-4 whitespace-nowrap text-xs text-gray-600">
                      {new Date(run.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2 pr-4">
                      <span
                        className={
                          run.status === 'success'
                            ? 'text-green-700'
                            : run.status === 'error'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }
                      >
                        {run.status}
                      </span>
                    </td>
                    <td className="py-2 pr-4 max-w-xs truncate text-xs text-gray-600" title={run.error ?? undefined}>
                      {run.error ?? '—'}
                    </td>
                    <td className="py-2">
                      {run.result !== undefined && run.result !== null ? (
                        <>
                          <button
                            type="button"
                            className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
                            onClick={() =>
                              setExpandedRunId((cur) =>
                                cur === run.id ? null : run.id
                              )
                            }
                          >
                            {expandedRunId === run.id ? 'Hide' : 'Show'} JSON
                          </button>
                          {expandedRunId === run.id ? (
                            <pre className="mt-2 max-h-48 overflow-auto rounded bg-gray-50 p-2 text-xs text-gray-800">
                              {JSON.stringify(run.result, null, 2)}
                            </pre>
                          ) : null}
                        </>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
