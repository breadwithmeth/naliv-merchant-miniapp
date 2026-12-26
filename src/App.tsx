import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ToastViewport } from './components/ToastViewport';
import { useThemeSync } from './lib/theme';
import { hasWorkspace, isAuthenticated, useAuthStore } from './store/auth';
import { BusinessSelectPage } from './pages/BusinessSelectPage';
import { CourierLocationsPage } from './pages/CourierLocationsPage';
import { CourierReportsPage } from './pages/CourierReportsPage';
import { CourierShiftDocumentPage } from './pages/CourierShiftDocumentPage';
import { CourierShiftDetailPage } from './pages/CourierShiftDetailPage';
import { CourierShiftsPage } from './pages/CourierShiftsPage';
import { LoginPage } from './pages/LoginPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { OrdersPage } from './pages/OrdersPage';
import { useTelegramBackButton, useTelegramMiniApp } from './telegram/hooks';

function ProtectedRoute() {
  const authenticated = useAuthStore(isAuthenticated);
  const workspaceReady = useAuthStore(hasWorkspace);

  if (!authenticated) return <Navigate to="/login" replace />;
  if (!workspaceReady) return <Navigate to="/select-business" replace />;
  return <Layout />;
}

function BusinessSelectRoute() {
  const authenticated = useAuthStore(isAuthenticated);
  const mode = useAuthStore((state) => state.mode);

  if (!authenticated) return <Navigate to="/login" replace />;
  if (mode !== 'packer') return <Navigate to="/" replace />;
  return <BusinessSelectPage />;
}

function TelegramBackButtonBridge() {
  useTelegramBackButton();
  return null;
}

export function App() {
  useTelegramMiniApp();
  useThemeSync();

  return (
    <BrowserRouter>
      <TelegramBackButtonBridge />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/select-business" element={<BusinessSelectRoute />} />
        <Route element={<ProtectedRoute />}>
          <Route index element={<OrdersPage />} />
          <Route path="/orders/:orderId" element={<OrderDetailPage />} />
          <Route
            path="/orders/:orderId/locations"
            element={<CourierLocationsPage />}
          />
          <Route path="/couriers/locations" element={<CourierLocationsPage />} />
          <Route path="/couriers/reports" element={<CourierReportsPage />} />
          <Route path="/couriers/shifts" element={<CourierShiftsPage />} />
          <Route
            path="/couriers/shifts/:shiftId"
            element={<CourierShiftDetailPage />}
          />
          <Route
            path="/couriers/shift-documents/:documentId"
            element={<CourierShiftDocumentPage />}
          />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastViewport />
    </BrowserRouter>
  );
}
