// ─────────────────────────────────────────────────────────
// Top Header Bar
// Shows app name, live unread notification badge, and profile link
// ─────────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bell, User, GraduationCap, UserPlus } from 'lucide-react';
import {
  appCollection as collection,
  appQuery as query,
  appWhere as where,
  appOnSnapshot as onSnapshot,
} from '../../lib/dataService';
import { db } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { canAddMembers } from '../../utils/permissions';
import { INVITE_STATUS } from '../../utils/constants';

export default function Header() {
  const { userData } = useAuth();
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [pendingInvites, setPendingInvites] = useState(0);

  // Live listener for unread notifications
  useEffect(() => {
    if (!userData?.id) return;

    const q = query(
      collection(db, 'notifications'),
      where('targetUsers', 'array-contains', userData.id)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const count = snap.docs.filter((d) => !d.data().read).length;
        setUnreadNotifs(count);
      },
      (err) => console.warn('Notification badge listener:', err)
    );

    return () => unsubscribe();
  }, [userData?.id]);

  // Live listener for pending member invites
  useEffect(() => {
    if (!userData?.phone) return;

    const q = query(
      collection(db, 'invites'),
      where('phone', '==', userData.phone),
      where('status', '==', INVITE_STATUS.PENDING)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => setPendingInvites(snap.size),
      (err) => console.warn('Invite badge listener:', err)
    );

    return () => unsubscribe();
  }, [userData?.phone]);

  const totalBadge = unreadNotifs + pendingInvites;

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

        {/* Right side: Add Members + Notifications + Profile */}
        <div className="flex items-center gap-2">
          {canAddMembers(userData?.role) && (
            <Link
              to="/members"
              title="Add Members"
              className="flex items-center gap-1.5 p-2 text-gray-500 hover:text-indigo-600 hover:bg-gray-100 rounded-full transition-colors"
            >
              <UserPlus size={22} />
              <span className="hidden sm:inline text-sm font-medium">Add Members</span>
            </Link>
          )}

          {/* Notification Bell with live unread count */}
          <Link
            to="/notifications"
            aria-label="Notifications"
            className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors"
          >
            <Bell size={22} />
            {totalBadge > 0 && (
              <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 bg-rose-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center ring-2 ring-white">
                {totalBadge > 9 ? '9+' : totalBadge}
              </span>
            )}
          </Link>

          {/* Profile */}
          <Link
            to="/profile"
            aria-label="Profile"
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
