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
    <div className="space-y-6">
      <div className="h-8 w-64 animate-pulse rounded-lg bg-border/80" />
      <div className="h-44 animate-pulse rounded-3xl bg-border/60" />
    </div>
  );
}

const linkBack =
  'text-sm font-medium text-accent underline-offset-4 hover:text-accent-hover hover:underline focus-visible:rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

const outlineBtn =
  'rounded-full border border-border-strong bg-card px-4 py-2 text-sm font-medium text-ink shadow-sm transition hover:bg-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

const dangerOutlineBtn =
  'rounded-full border border-red-200 bg-card px-4 py-2 text-sm font-medium text-red-700 shadow-sm transition hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

const cardSection = 'rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6';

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
    <div className="space-y-8">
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
        <Link to="/" className={linkBack}>
          ← Workflows
        </Link>
      </div>

      {row.invokeUrl ? (
        <section
          className={`${cardSection} border-accent/20 bg-accent-muted/40 text-sm text-ink`}
        >
          <h2 className="font-semibold text-ink">Trigger API</h2>
          <p className="mt-2 text-muted-foreground">
            <code className="rounded-md border border-border bg-card px-1.5 py-0.5 text-xs">
              POST
            </code>{' '}
            the URL below with a JSON body. The body is the{' '}
            <strong className="text-ink">payload</strong> only (any JSON object; omit or use{' '}
            <code className="rounded-md border border-border bg-card px-1.5 py-0.5 text-xs">
              {}
            </code>{' '}
            for an empty payload). Invoke succeeds only when status is{' '}
            <strong className="text-ink">active</strong> (draft returns 409).
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="max-w-full break-all rounded-xl border border-border bg-card px-3 py-2 text-xs text-ink shadow-sm">
              {row.invokeUrl}
            </code>
            <button
              type="button"
              className="shrink-0 rounded-full border border-border-strong bg-card px-3 py-1.5 text-xs font-medium text-ink shadow-sm transition hover:bg-background"
              onClick={() => void navigator.clipboard.writeText(row.invokeUrl!)}
            >
              Copy
            </button>
          </div>
          <div className="mt-5 border-t border-accent/25 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-accent">
              run(input) envelope
            </h3>
            <p className="mt-2 text-muted-foreground">
              Your exported{' '}
              <code className="rounded-md border border-border bg-card px-1.5 py-0.5 text-xs">run</code>{' '}
              receives a single argument: a versioned object built by the server (not the raw POST
              body):
            </p>
            <ul className="mt-3 list-inside list-disc space-y-1.5 text-muted-foreground">
              <li>
                <code className="rounded-md border border-border bg-card px-1.5 py-0.5 text-xs">
                  schemaVersion
                </code>{' '}
                — <code className="text-xs">1</code> (forward compatibility)
              </li>
              <li>
                <code className="rounded-md border border-border bg-card px-1.5 py-0.5 text-xs">
                  payload
                </code>{' '}
                — your POST JSON object (default <code className="text-xs">{}</code>)
              </li>
              <li>
                <code className="rounded-md border border-border bg-card px-1.5 py-0.5 text-xs">
                  triggeredAt
                </code>{' '}
                — ISO 8601 timestamp when the run was started
              </li>
              <li>
                <code className="rounded-md border border-border bg-card px-1.5 py-0.5 text-xs">
                  workflowId
                </code>{' '}
                — this workflow&apos;s id
              </li>
              <li>
                <code className="rounded-md border border-border bg-card px-1.5 py-0.5 text-xs">
                  invocationId
                </code>{' '}
                — this run&apos;s id (same as the invoke response{' '}
                <code className="text-xs">runId</code>)
              </li>
            </ul>
          </div>
        </section>
      ) : null}

      <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">{row.name}</h1>
          <p className="mt-1 font-mono text-sm text-muted-foreground">{row.slug}</p>
          <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted">
            {row.status}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Updated {new Date(row.updatedAt).toLocaleString()}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/workflows/${id}/edit`} className={outlineBtn}>
            Edit
          </Link>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className={dangerOutlineBtn}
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
        <section className={cardSection}>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Code preview
          </h2>
          <pre className="mt-4 max-h-80 overflow-auto rounded-2xl border border-border bg-background p-4 text-xs text-ink">
            {codeQ.data?.code ?? ''}
          </pre>
        </section>
      )}

      <section className={cardSection}>
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
          Invoke logs
        </h2>
        {runsQ.isLoading ? (
          <p className="mt-4 text-sm text-muted-foreground">Loading runs…</p>
        ) : runsQ.isError ? (
          <p className="mt-4 text-sm text-red-600">
            {formatApiError(runsQ.error)}
          </p>
        ) : runsQ.data && runsQ.data.runs.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">No invocations yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm text-ink">
              <thead>
                <tr className="border-b border-border text-xs font-semibold uppercase tracking-wider text-muted">
                  <th className="py-3 pr-4">Time</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4">Error</th>
                  <th className="py-3">Result</th>
                </tr>
              </thead>
              <tbody>
                {runsQ.data?.runs.map((run) => (
                  <tr key={run.id} className="border-b border-border/80 align-top">
                    <td className="py-3 pr-4 whitespace-nowrap text-xs text-muted-foreground">
                      {new Date(run.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 pr-4">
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
                    <td
                      className="max-w-xs truncate py-3 pr-4 text-xs text-muted-foreground"
                      title={run.error ?? undefined}
                    >
                      {run.error ?? '—'}
                    </td>
                    <td className="py-3">
                      {run.result !== undefined && run.result !== null ? (
                        <>
                          <button
                            type="button"
                            className="text-xs font-medium text-accent hover:text-accent-hover"
                            onClick={() =>
                              setExpandedRunId((cur) =>
                                cur === run.id ? null : run.id
                              )
                            }
                          >
                            {expandedRunId === run.id ? 'Hide' : 'Show'} JSON
                          </button>
                          {expandedRunId === run.id ? (
                            <pre className="mt-2 max-h-48 overflow-auto rounded-xl border border-border bg-background p-3 text-xs text-ink">
                              {JSON.stringify(run.result, null, 2)}
                            </pre>
                          ) : null}
                        </>
                      ) : (
                        <span className="text-xs text-muted">—</span>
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
