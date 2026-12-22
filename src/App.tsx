import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ApiStatusProvider } from './context/ApiStatusContext';
import { AppDataProvider } from './context/AppDataContext';
import { ToastProvider } from './components/ui/Toast';
import { AppLayout } from './components/layout/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { StudentsPage } from './pages/StudentsPage';
import { StudentProfilePage } from './pages/StudentProfilePage';
import { ModelAPage } from './pages/ModelAPage';
import { ModelBPage } from './pages/ModelBPage';
import { PredictionHistoryPage } from './pages/PredictionHistoryPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AdminPage } from './pages/AdminPage';

import { Loader2 } from 'lucide-react';

function AuthLoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F5F7F6] dark:bg-[#080B0A] text-[#064E3B] dark:text-[#D4AF37]">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="h-7 w-7 animate-spin" />
        <p className="text-sm font-medium text-[#64748B] dark:text-slate-400">
          Verifying staff session...
        </p>
      </div>
    </div>
  );
}

function ProtectedShell({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <AuthLoadingScreen />;
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <AppLayout>{children}</AppLayout>;
}

function AppRoutes() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <AuthLoadingScreen />;

  return (
    <Routes>
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <LoginPage />}
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedShell>
            <DashboardPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/students"
        element={
          <ProtectedShell>
            <StudentsPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/students/:id"
        element={
          <ProtectedShell>
            <StudentProfilePage />
          </ProtectedShell>
        }
      />
      <Route
        path="/predict/combination"
        element={
          <ProtectedShell>
            <ModelAPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/predict/success"
        element={
          <ProtectedShell>
            <ModelBPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/history"
        element={
          <ProtectedShell>
            <PredictionHistoryPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/analytics"
        element={
          <ProtectedShell>
            <AnalyticsPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedShell>
            <AdminPage />
          </ProtectedShell>
        }
      />
      <Route
        path="*"
        element={<Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />}
      />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ApiStatusProvider>
          <AppDataProvider>
            <ToastProvider>
              <BrowserRouter>
                <AppRoutes />
              </BrowserRouter>
            </ToastProvider>
          </AppDataProvider>
        </ApiStatusProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
