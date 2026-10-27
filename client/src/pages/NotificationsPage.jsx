// ─────────────────────────────────────────────────────────
// Notifications Page
// In-app notification list
// ─────────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
import {
  appCollection as collection,
  appQuery as query,
  appWhere as where,
  appOrderBy as orderBy,
  appLimit as limit,
  appGetDocs as getDocs,
  appDoc as doc,
  appUpdateDoc as updateDoc,
} from '../lib/dataService';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { formatRelativeTime } from '../utils/helpers';
import { Bell, Megaphone, CalendarDays, Briefcase } from 'lucide-react';
import EmptyState from '../components/common/EmptyState';
import LoadingSpinner from '../components/common/LoadingSpinner';

const iconMap = {
  announcement: Megaphone,
  event: CalendarDays,
  placement: Briefcase,
  general: Bell,
};

export default function NotificationsPage() {
  const { userData } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userData) return;

    async function fetchNotifications() {
      try {
        const q = query(
          collection(db, 'notifications'),
          where('targetUsers', 'array-contains', userData.id),
          orderBy('createdAt', 'desc'),
          limit(50)
        );
        const snapshot = await getDocs(q);
        setNotifications(
          snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
        );
      } catch (error) {
        console.error('Error fetching notifications:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchNotifications();
  }, [userData]);

  // Mark notification as read
  async function markAsRead(notifId) {
    try {
      await updateDoc(doc(db, 'notifications', notifId), { read: true });
      setNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
      );
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  }

  if (loading) return <LoadingSpinner />;

  return (
    <div className="page-container animate-fade-in">
      <h1 className="section-heading">Notifications</h1>

      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description="You're all caught up!"
        />
      ) : (
        <div className="space-y-2">
          {notifications.map((notif) => {
            const Icon = iconMap[notif.type] || Bell;
            return (
              <div
                key={notif.id}
                onClick={() => !notif.read && markAsRead(notif.id)}
                className={`card flex items-start gap-3 cursor-pointer transition-colors ${
                  notif.read ? 'opacity-60' : 'border-l-4 border-l-indigo-500'
                }`}
              >
                <div className="p-2 bg-indigo-50 rounded-lg">
                  <Icon size={18} className="text-indigo-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900">{notif.title}</p>
                  <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{notif.message}</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {formatRelativeTime(notif.createdAt)}
                  </p>
                </div>
                {!notif.read && (
                  <div className="w-2.5 h-2.5 bg-indigo-600 rounded-full mt-1 flex-shrink-0" />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
