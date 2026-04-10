import Editor from '@monaco-editor/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { WorkflowRow } from 'shared';
import { workflowRowSchema } from 'shared';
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
  initialRow?: WorkflowRow;
  initialCode?: string;
  onSuccess: (row: WorkflowRow) => void;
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
        return workflowRowSchema.parse(data);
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
      return workflowRowSchema.parse(data);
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
