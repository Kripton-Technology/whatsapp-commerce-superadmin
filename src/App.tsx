import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { SuperAdminLogin } from './pages/SuperAdminLogin';
import { SuperAdminLayout } from './components/SuperAdminLayout';
import { SuperAdminDashboard } from './pages/SuperAdminDashboard';
import { SuperAdminStores } from './pages/SuperAdminStores';
import { SuperAdminPayments } from './pages/SuperAdminPayments';
import { SuperAdminSettings } from './pages/SuperAdminSettings';
import { SuperAdminInstitutions } from './pages/SuperAdminInstitutions';
import { SuperAdminGraduates } from './pages/SuperAdminGraduates';
import { SuperAdminLedger } from './pages/SuperAdminLedger';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<SuperAdminLogin />} />

        {/* Protected SuperAdmin Area */}
        <Route path="/" element={<SuperAdminLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<SuperAdminDashboard />} />
          <Route path="stores" element={<SuperAdminStores />} />
          <Route path="payments" element={<SuperAdminPayments />} />
          <Route path="institutions" element={<SuperAdminInstitutions />} />
          <Route path="graduates" element={<SuperAdminGraduates />} />
          <Route path="ledger" element={<SuperAdminLedger />} />
          <Route path="settings" element={<SuperAdminSettings />} />
        </Route>

        {/* Catch all */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

