import { Route, Routes } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { WorkflowDetailPage } from './pages/WorkflowDetailPage';
import { WorkflowEditPage } from './pages/WorkflowEditPage';
import { WorkflowNewPage } from './pages/WorkflowNewPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="workflows/new" element={<WorkflowNewPage />} />
        <Route path="workflows/:id/edit" element={<WorkflowEditPage />} />
        <Route path="workflows/:id" element={<WorkflowDetailPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
