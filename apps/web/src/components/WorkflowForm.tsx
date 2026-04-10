import Editor from '@monaco-editor/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { WorkflowRowWithInvokeUrl } from 'shared';
import { workflowRowWithInvokeUrlSchema } from 'shared';
import { api, formatApiError, getApiErrorPayload, zodFieldMessages } from '../lib/api';
import { ErrorBanner } from './ErrorBanner';

export const DEFAULT_WORKFLOW_CODE = `// Workflow code
export async function run() {
  return { ok: true };
}
`;

const labelClass =
  'text-xs font-semibold uppercase tracking-wider text-muted';

const inputClass =
  'rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-ink shadow-sm transition focus-visible:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

const primaryBtn =
  'inline-flex items-center justify-center rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50';

const secondaryBtn =
  'rounded-full border border-border-strong bg-card px-5 py-2.5 text-sm font-medium text-ink shadow-sm transition hover:bg-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

type Props = {
  mode: 'create' | 'edit';
  userId: string;
  workflowId?: string;
  initialRow?: WorkflowRowWithInvokeUrl;
  initialCode?: string;
  onSuccess: (row: WorkflowRowWithInvokeUrl) => void;
  onCancel?: () => void;
};

export function WorkflowForm({
  mode,
  userId,
  workflowId,
  initialRow,
  initialCode,
  onSuccess,
  onCancel,
}: Props) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(initialRow?.name ?? 'My workflow');
  const [slug, setSlug] = useState(
    () => initialRow?.slug ?? `wf-${Date.now().toString(36)}`
  );
  const [status, setStatus] = useState<'draft' | 'active'>(
    initialRow?.status ?? 'draft'
  );
  const [code, setCode] = useState(initialCode ?? DEFAULT_WORKFLOW_CODE);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitErrorDismissed, setSubmitErrorDismissed] = useState(false);

  const saveMutation = useMutation({
    mutationFn: async () => {
      setFieldErrors({});
      setSubmitErrorDismissed(false);
      if (mode === 'create') {
        const { data } = await api.post('/workflows', {
          userId,
          name,
          slug,
          status,
          code,
        });
        return workflowRowWithInvokeUrlSchema.parse(data);
      }
      if (!workflowId) {
        throw new Error('Missing workflow id');
      }
      const { data } = await api.patch(`/workflows/${workflowId}`, {
        name,
        slug,
        status,
        code,
      });
      return workflowRowWithInvokeUrlSchema.parse(data);
    },
    onSuccess: (row) => {
      void queryClient.invalidateQueries({ queryKey: ['workflows', userId] });
      void queryClient.invalidateQueries({ queryKey: ['workflows'] });
      void queryClient.invalidateQueries({ queryKey: ['workflow', row.id] });
      void queryClient.invalidateQueries({ queryKey: ['workflow-code', row.id] });
      onSuccess(row);
    },
    onError: (err) => {
      const payload = getApiErrorPayload(err);
      const fields = zodFieldMessages(payload?.details);
      if (fields) setFieldErrors(fields);
    },
  });

  const submitError =
    saveMutation.isError && !submitErrorDismissed
      ? formatApiError(saveMutation.error)
      : null;

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">
          {mode === 'create' ? 'New workflow' : 'Edit workflow'}
        </h1>
        <p className="text-sm text-muted-foreground">
          {mode === 'create'
            ? 'Create a workflow with JavaScript. Code is validated before save.'
            : 'Update metadata and code. Changes are saved to the database and disk.'}
        </p>
      </div>

      {submitError ? (
        <ErrorBanner
          message={submitError}
          onDismiss={() => setSubmitErrorDismissed(true)}
        />
      ) : null}

      <div className="grid gap-6 rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="grid gap-2">
          <label htmlFor="wf-name" className={labelClass}>
            Name
          </label>
          <input
            id="wf-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
            autoComplete="off"
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? 'wf-name-err' : undefined}
          />
          {fieldErrors.name ? (
            <p id="wf-name-err" className="text-sm text-red-600" role="status">
              {fieldErrors.name}
            </p>
          ) : null}
        </div>

        <div className="grid gap-2">
          <label htmlFor="wf-slug" className={labelClass}>
            Slug
          </label>
          <input
            id="wf-slug"
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className={inputClass}
            autoComplete="off"
            aria-invalid={Boolean(fieldErrors.slug)}
            aria-describedby={fieldErrors.slug ? 'wf-slug-err' : undefined}
          />
          {fieldErrors.slug ? (
            <p id="wf-slug-err" className="text-sm text-red-600" role="status">
              {fieldErrors.slug}
            </p>
          ) : null}
        </div>

        <div className="grid gap-2">
          <label htmlFor="wf-status" className={labelClass}>
            Status
          </label>
          <select
            id="wf-status"
            value={status}
            onChange={(e) =>
              setStatus(e.target.value as 'draft' | 'active')
            }
            className={`max-w-xs ${inputClass}`}
          >
            <option value="draft">Draft</option>
            <option value="active">Active</option>
          </select>
        </div>

        <div className="grid gap-2">
          <span className={labelClass}>Code</span>
          <div className="overflow-hidden rounded-2xl border border-border">
            <Editor
              height="min(55vh, 480px)"
              defaultLanguage="javascript"
              theme="light"
              value={code}
              onChange={(v) => setCode(v ?? '')}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, monospace',
                scrollBeyondLastLine: false,
              }}
            />
          </div>
          {fieldErrors.code ? (
            <p className="text-sm text-red-600" role="status">
              {fieldErrors.code}
            </p>
          ) : null}
        </div>

        {saveMutation.isSuccess && saveMutation.data?.invokeUrl ? (
          <section
            className="rounded-3xl border border-accent/20 bg-accent-muted/40 p-4 text-sm text-ink sm:p-5"
            aria-live="polite"
          >
            <h2 className="font-semibold text-ink">Trigger URL</h2>
            <p className="mt-2 text-muted-foreground">
              Use{' '}
              <code className="rounded-md border border-border bg-card px-1.5 py-0.5 text-xs">
                POST
              </code>{' '}
              when the workflow is <strong className="text-ink">active</strong>. Draft workflows return{' '}
              <code className="text-xs">409</code> until activated.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code className="max-w-full break-all rounded-xl border border-border bg-card px-3 py-2 text-xs text-ink shadow-sm">
                {saveMutation.data.invokeUrl}
              </code>
              <button
                type="button"
                className="shrink-0 rounded-full border border-border-strong bg-card px-3 py-1.5 text-xs font-medium text-ink shadow-sm transition hover:bg-background"
                onClick={() =>
                  void navigator.clipboard.writeText(saveMutation.data.invokeUrl!)
                }
              >
                Copy
              </button>
            </div>
          </section>
        ) : null}

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
            className={primaryBtn}
          >
            {saveMutation.isPending
              ? 'Saving…'
              : mode === 'create'
                ? 'Create workflow'
                : 'Save changes'}
          </button>
          {onCancel ? (
            <button type="button" onClick={onCancel} className={secondaryBtn}>
              Cancel
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
