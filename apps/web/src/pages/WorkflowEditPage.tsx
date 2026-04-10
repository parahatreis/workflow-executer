import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  workflowCodeResponseSchema,
  workflowRowWithInvokeUrlSchema,
} from 'shared';
import { api, formatApiError } from '../lib/api';
import { ErrorBanner } from '../components/ErrorBanner';
import { WorkflowForm } from '../components/WorkflowForm';

function EditSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-10 w-full max-w-lg animate-pulse rounded-lg bg-gray-200" />
      <div className="h-64 animate-pulse rounded-xl bg-gray-200" />
    </div>
  );
}

export function WorkflowEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();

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

  if (!id) return <Navigate to="/" replace />;

  if (wf.isLoading || codeQ.isLoading) return <EditSkeleton />;

  if (wf.isError) {
    return (
      <div className="space-y-4">
        <ErrorBanner message={formatApiError(wf.error)} />
        <Link
          to="/"
          className="text-sm font-medium text-indigo-600 hover:text-indigo-800"
        >
          ← Back to workflows
        </Link>
      </div>
    );
  }

  if (codeQ.isError) {
    return (
      <div className="space-y-4">
        <ErrorBanner message={formatApiError(codeQ.error)} />
        <Link
          to={`/workflows/${id}`}
          className="text-sm font-medium text-indigo-600 hover:text-indigo-800"
        >
          ← Workflow details
        </Link>
      </div>
    );
  }

  const row = wf.data;
  const codePayload = codeQ.data;
  if (!row || !codePayload) {
    return null;
  }

  const code = codePayload.code;

  return (
    <WorkflowForm
      key={id}
      mode="edit"
      userId={row.userId}
      workflowId={id}
      initialRow={row}
      initialCode={code}
      onSuccess={() => navigate(`/workflows/${id}`)}
      onCancel={() => navigate(`/workflows/${id}`)}
    />
  );
}
