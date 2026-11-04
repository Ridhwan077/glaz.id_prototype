import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './components/ui/Toast';
import AppLayout from './components/layout/AppLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import StaffDashboard from './pages/StaffDashboard';
import BookingList from './pages/BookingList';
import BookingForm from './pages/BookingForm';
import CalendarView from './pages/CalendarView';
import CustomersVehicles from './pages/CustomersVehicles';
import ServicesPricing from './pages/ServicesPricing';
import StaffManagement from './pages/StaffManagement';
import FinancePage from './pages/FinancePage';
import SettingsPage from './pages/SettingsPage';
import { Loader2 } from 'lucide-react';

function ProtectedRoute({ children, ownerOnly = false }) {
  const { user, loading, isOwner } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-page-bg flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (ownerOnly && !isOwner) {
    return <Navigate to="/" replace />;
  }

  return children;
}

function RoleBasedDashboard() {
  const { isStaff } = useAuth();
  return isStaff ? <StaffDashboard /> : <Dashboard />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            {/* Public Route */}
            <Route path="/login" element={<Login />} />

            {/* Protected Routes */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<RoleBasedDashboard />} />
              <Route path="booking" element={<BookingList />} />
              <Route path="booking/new" element={<BookingForm />} />
              <Route path="booking/:id" element={<BookingList />} />
              <Route path="calendar" element={<CalendarView />} />
              <Route path="customers" element={<CustomersVehicles />} />
              <Route path="services" element={<ServicesPricing />} />
              <Route
                path="staff"
                element={
                  <ProtectedRoute ownerOnly>
                    <StaffManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="finance"
                element={
                  <ProtectedRoute ownerOnly>
                    <FinancePage />
                  </ProtectedRoute>
                }
              />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
