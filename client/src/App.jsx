// ─────────────────────────────────────────────────────────
// Campus Connect – Main Application Root
// Full React Router setup, Auth Provider, Role-Based Route Guards,
// and Toast Notification Container.
// ─────────────────────────────────────────────────────────
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './contexts/AuthContext';
import { ROLES } from './utils/constants';

// Layout
import AppLayout from './components/layout/AppLayout';
import ProtectedRoute from './components/auth/ProtectedRoute';

// Pages
import HomePage from './pages/HomePage';
import AnnouncementsPage from './pages/AnnouncementsPage';
import EventsPage from './pages/EventsPage';
import EventDetailPage from './pages/EventDetailPage';
import MyTicketsPage from './pages/MyTicketsPage';
import GateCheckInPage from './pages/GateCheckInPage';
import AdminSalesDashboardPage from './pages/AdminSalesDashboardPage';
import DiscussionPage from './pages/DiscussionPage';
import PlacementsPage from './pages/PlacementsPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import JoinPage from './pages/JoinPage';
import MembersPage from './pages/MembersPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        {/* Global Toast Notification System */}
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#0F172A',
              color: '#F8FAFC',
              fontSize: '13px',
              borderRadius: '10px',
              padding: '10px 16px',
            },
            success: {
              iconTheme: {
                primary: '#10B981',
                secondary: '#FFFFFF',
              },
            },
            error: {
              iconTheme: {
                primary: '#EF4444',
                secondary: '#FFFFFF',
              },
            },
          }}
        />

        <Routes>
          {/* Public Auth Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          {/* Invitation link from SMS – works signed in or out */}
          <Route path="/join/:inviteId" element={<JoinPage />} />

          {/* Authenticated Application Shell */}
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            {/* Main Tabs */}
            <Route index element={<HomePage />} />
            <Route path="announcements" element={<AnnouncementsPage />} />
            <Route path="events" element={<EventsPage />} />
            <Route path="events/:id" element={<EventDetailPage />} />
            <Route path="discussion" element={<DiscussionPage />} />
            <Route path="placements" element={<PlacementsPage />} />

            {/* Profile & Notifications */}
            <Route path="profile" element={<ProfilePage />} />
            <Route path="notifications" element={<NotificationsPage />} />

            {/* Add Members: principal, HOD and faculty (students cannot add anyone) */}
            <Route
              path="members"
              element={
                <ProtectedRoute allowedRoles={[ROLES.FACULTY, ROLES.HOD, ROLES.PRINCIPAL]}>
                  <MembersPage />
                </ProtectedRoute>
              }
            />

            {/* Student Specific */}
            <Route path="my-tickets" element={<MyTicketsPage />} />

            {/* Staff Only: Gate QR Scanner */}
            <Route
              path="gate-checkin"
              element={
                <ProtectedRoute allowedRoles={[ROLES.FACULTY, ROLES.HOD, ROLES.PRINCIPAL]}>
                  <GateCheckInPage />
                </ProtectedRoute>
              }
            />

            {/* Executive Staff Only: Sales Analytics & CSV Export */}
            <Route
              path="admin/sales"
              element={
                <ProtectedRoute allowedRoles={[ROLES.HOD, ROLES.PRINCIPAL]}>
                  <AdminSalesDashboardPage />
                </ProtectedRoute>
              }
            />
          </Route>

          {/* Catch-all fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
