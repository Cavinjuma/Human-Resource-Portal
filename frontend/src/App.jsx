import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import AppLayout from './components/layout/AppLayout';
import LoginPage from './pages/LoginPage';

// Employee pages
import EmployeeDashboard from './pages/employee/Dashboard';
import LeaveManagement from './pages/employee/Leave';
import Payslips from './pages/employee/Payslips';
import Profile from './pages/employee/Profile';

// Admin Pages
import AdminDashboard from './pages/admin/Dashboard';
import Employees from './pages/admin/Employees';
import AdminLeave from './pages/admin/LeaveManagement';
import AdminPayroll from './pages/admin/Payroll';
import ImportEmployees from './pages/admin/ImportEmployees';


import { PageSpinner } from './components/common';

// ── Guards ────────────────────────────────────────────────────────────────────
const RequireAuth = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <PageSpinner />;
  if (!user)   return <Navigate to="/login" replace />;
  return children;
};

const RequireRole = ({ role, children }) => {
  const { user } = useAuth();
  if (user?.role !== role) return <Navigate to="/dashboard" replace />;
  return children;
};

// ── Layouts ───────────────────────────────────────────────────────────────────
const EmployeeLayout = ({ children }) => (
  <RequireAuth>
    <RequireRole role="employee">
      <AppLayout>{children}</AppLayout>
    </RequireRole>
  </RequireAuth>
);

const AdminLayout = ({ children }) => (
  <RequireAuth>
    <RequireRole role="admin">
      <AppLayout>{children}</AppLayout>
    </RequireRole>
  </RequireAuth>
);

// ── Root redirect based on role ───────────────────────────────────────────────
const RootRedirect = () => {
  const { user, loading } = useAuth();
  if (loading) return <PageSpinner />;
  if (!user)   return <Navigate to="/login" replace />;
  return <Navigate to="/dashboard" replace />;
};

// ── App ───────────────────────────────────────────────────────────────────────
function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/"      element={<RootRedirect />} />

      {/* Employee routes */}
      {user?.role !== 'admin' && (<>
        <Route path="/dashboard" element={<EmployeeLayout><EmployeeDashboard /></EmployeeLayout>} />
        <Route path="/leave" element={<EmployeeLayout><LeaveManagement /></EmployeeLayout>} />
        <Route path="/payslips" element={<EmployeeLayout><Payslips /></EmployeeLayout>} />
        <Route path="/profile" element={<EmployeeLayout><Profile /></EmployeeLayout>} />
      </>)}

      {/* Admin routes */}
      {user?.role === 'admin' && (<>
        <Route path="/dashboard" element={<AdminLayout><AdminDashboard /></AdminLayout>} />
        <Route path="/employees" element={<AdminLayout><Employees /></AdminLayout>} />
        <Route path="/import-employees" element={<AdminLayout><ImportEmployees /></AdminLayout>} />
        <Route path="/leave" element={<AdminLayout><AdminLeave /></AdminLayout>} />
        <Route path="/payroll" element={<AdminLayout><AdminPayroll /></AdminLayout>} />
      </>)}

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: { fontFamily: '"DM Sans", sans-serif', fontSize: '14px', borderRadius: '12px', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' },
            success: { iconTheme: { primary: '#0F6E56', secondary: '#fff' } },
          }}
        />
      </BrowserRouter>
    </AuthProvider>
  );
}
