import { Navigate, useNavigate } from 'react-router-dom';
import { WorkflowForm } from '../components/WorkflowForm';
import { useCurrentUserId } from '../hooks/useCurrentUserId';

export function WorkflowNewPage() {
  const navigate = useNavigate();
  const { userId, needsUser } = useCurrentUserId();

  if (needsUser || !userId) {
    return <Navigate to="/" replace />;
  }

  return (
    <WorkflowForm
      mode="create"
      userId={userId}
      onSuccess={(row) => navigate(`/workflows/${row.id}`)}
      onCancel={() => navigate(-1)}
    />
  );
}
