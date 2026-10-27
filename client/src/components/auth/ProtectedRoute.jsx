// ─────────────────────────────────────────────────────────
// Protected Route Component
// Redirects unauthenticated users to /login and enforces optional role requirements
// ─────────────────────────────────────────────────────────
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import LoadingSpinner from '../common/LoadingSpinner';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { currentUser, userData, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  // Not logged in -> redirect to login
  if (!currentUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // If specific roles are required, verify user role
  if (allowedRoles && (!userData || !allowedRoles.includes(userData.role))) {
    return (
      <div className="page-container py-16 text-center">
        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
          !
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">Access Restricted</h2>
        <p className="text-sm text-gray-500 max-w-md mx-auto mb-6">
          You do not have permission to access this screen. Please contact your college administrator or HOD.
        </p>
        <a href="/" className="btn-primary inline-flex">Go to Home</a>
      </div>
    );
  }

  return children;
}

