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
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-gray-900">
          {mode === 'create' ? 'New workflow' : 'Edit workflow'}
        </h1>
        <p className="text-sm text-gray-500">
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

      <div className="grid gap-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="grid gap-2">
          <label
            htmlFor="wf-name"
            className="text-sm font-medium uppercase tracking-wide text-gray-500"
          >
            Name
          </label>
          <input
            id="wf-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 shadow-sm focus-visible:border-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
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
          <label
            htmlFor="wf-slug"
            className="text-sm font-medium uppercase tracking-wide text-gray-500"
          >
            Slug
          </label>
          <input
            id="wf-slug"
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 shadow-sm focus-visible:border-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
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
          <label
            htmlFor="wf-status"
            className="text-sm font-medium uppercase tracking-wide text-gray-500"
          >
            Status
          </label>
          <select
            id="wf-status"
            value={status}
            onChange={(e) =>
              setStatus(e.target.value as 'draft' | 'active')
            }
            className="max-w-xs rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 shadow-sm focus-visible:border-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <option value="draft">Draft</option>
            <option value="active">Active</option>
          </select>
        </div>

        <div className="grid gap-2">
          <span className="text-sm font-medium uppercase tracking-wide text-gray-500">
            Code
          </span>
          <div className="overflow-hidden rounded-lg border border-gray-200">
            <Editor
              height="min(55vh, 480px)"
              defaultLanguage="javascript"
              theme="light"
              value={code}
              onChange={(v) => setCode(v ?? '')}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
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
            className="rounded-xl border border-indigo-100 bg-indigo-50/80 p-4 text-sm text-indigo-950"
            aria-live="polite"
          >
            <h2 className="font-medium text-indigo-900">Trigger URL</h2>
            <p className="mt-1 text-indigo-800/90">
              Use{' '}
              <code className="rounded bg-white/80 px-1 py-0.5 text-xs">POST</code>{' '}
              when the workflow is <strong>active</strong>. Draft workflows return{' '}
              <code className="text-xs">409</code> until activated.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <code className="max-w-full break-all rounded border border-indigo-200 bg-white px-2 py-1.5 text-xs text-gray-900">
                {saveMutation.data.invokeUrl}
              </code>
              <button
                type="button"
                className="shrink-0 rounded border border-indigo-300 bg-white px-2 py-1 text-xs font-medium text-indigo-800 hover:bg-indigo-50"
                onClick={() =>
                  void navigator.clipboard.writeText(saveMutation.data.invokeUrl!)
                }
              >
                Copy
              </button>
            </div>
          </section>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
            className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50"
          >
            {saveMutation.isPending
              ? 'Saving…'
              : mode === 'create'
                ? 'Create workflow'
                : 'Save changes'}
          </button>
          {onCancel ? (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Cancel
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
