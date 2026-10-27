// ─────────────────────────────────────────────────────────
// Top Header Bar
// Shows app name, notification bell, and profile link
// ─────────────────────────────────────────────────────────
import { Link } from 'react-router-dom';
import { Bell, User, GraduationCap } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export default function Header() {
  const { userData } = useAuth();

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-gray-200">
      <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
        {/* App Logo & Name */}
        <Link to="/" className="flex items-center gap-2">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
            <GraduationCap size={20} className="text-white" />
          </div>
          <span className="font-bold text-lg text-gray-900">Campus Connect</span>
        </Link>

        {/* Right side: Notifications + Profile */}
        <div className="flex items-center gap-2">
          {/* Notification Bell */}
          <Link
            to="/notifications"
            className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors"
          >
            <Bell size={22} />
            {/* Notification dot – will be dynamic later */}
          </Link>

          {/* Profile */}
          <Link
            to="/profile"
            className="flex items-center gap-2 p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors"
          >
            <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center text-sm font-semibold">
              {userData?.name?.charAt(0)?.toUpperCase() || <User size={16} />}
            </div>
          </Link>
        </div>
      </div>
    </header>
  );
}
