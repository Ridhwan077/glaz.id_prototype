import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './components/ui/Toast';
import AppLayout from './components/layout/AppLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import StaffDashboard from './pages/StaffDashboard';
import StaffTasks from './pages/StaffTasks';
import StaffAttendance from './pages/StaffAttendance';
import StaffSchedule from './pages/StaffSchedule';
import BookingList from './pages/BookingList';
import BookingForm from './pages/BookingForm';
import CalendarView from './pages/CalendarView';
import CustomersVehicles from './pages/CustomersVehicles';
import ServicesPricing from './pages/ServicesPricing';
import StaffManagement from './pages/StaffManagement';
import FinancePage from './pages/FinancePage';
import RemindersPage from './pages/RemindersPage';
import SettingsPage from './pages/SettingsPage';
import PublicBooking from './pages/PublicBooking';
import { Loader2 } from 'lucide-react';

function ProtectedRoute({ children, ownerOnly = false, staffOnly = false }) {
  const { user, loading, isOwner, isStaff } = useAuth();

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

  if (staffOnly && !isStaff) {
    return <Navigate to="/" replace />;
  }

  return children;
}

function RoleBasedDashboard() {
  const { isOwner, isStaff } = useAuth();
  if (isStaff) return <StaffDashboard />;
  if (isOwner) return <Dashboard />;
  return <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
          <Routes>
            {/* Public Route */}
            <Route path="/login" element={<Login />} />
            <Route path="/booking/publik" element={<PublicBooking />} />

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

              {/* Staff-only Routes */}
              <Route
                path="my-tasks"
                element={
                  <ProtectedRoute staffOnly>
                    <StaffTasks />
                  </ProtectedRoute>
                }
              />
              <Route
                path="my-attendance"
                element={
                  <ProtectedRoute staffOnly>
                    <StaffAttendance />
                  </ProtectedRoute>
                }
              />
              <Route
                path="my-schedule"
                element={
                  <ProtectedRoute staffOnly>
                    <StaffSchedule />
                  </ProtectedRoute>
                }
              />

              {/* Owner-only Routes */}
              <Route
                path="booking"
                element={
                  <ProtectedRoute ownerOnly>
                    <BookingList />
                  </ProtectedRoute>
                }
              />
              <Route
                path="booking/new"
                element={
                  <ProtectedRoute ownerOnly>
                    <BookingForm />
                  </ProtectedRoute>
                }
              />
              <Route
                path="booking/:id"
                element={
                  <ProtectedRoute ownerOnly>
                    <BookingList />
                  </ProtectedRoute>
                }
              />
              <Route
                path="booking/:id/edit"
                element={
                  <ProtectedRoute ownerOnly>
                    <BookingForm />
                  </ProtectedRoute>
                }
              />
              <Route
                path="calendar"
                element={
                  <ProtectedRoute ownerOnly>
                    <CalendarView />
                  </ProtectedRoute>
                }
              />
              <Route
                path="customers"
                element={
                  <ProtectedRoute ownerOnly>
                    <CustomersVehicles />
                  </ProtectedRoute>
                }
              />
              <Route
                path="services"
                element={
                  <ProtectedRoute ownerOnly>
                    <ServicesPricing />
                  </ProtectedRoute>
                }
              />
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
              <Route
                path="reminders"
                element={
                  <ProtectedRoute ownerOnly>
                    <RemindersPage />
                  </ProtectedRoute>
                }
              />

              {/* Shared Route (internally role-filtered) */}
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
