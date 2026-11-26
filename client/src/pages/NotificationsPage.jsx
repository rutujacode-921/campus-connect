// ─────────────────────────────────────────────────────────
// Notifications Page
// In-app notification list + pending "Add Members" invitations for this phone
// ─────────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  appCollection as collection,
  appQuery as query,
  appWhere as where,
  appOrderBy as orderBy,
  appLimit as limit,
  appGetDocs as getDocs,
  appDoc as doc,
  appUpdateDoc as updateDoc,
  appOnSnapshot as onSnapshot,
} from '../lib/dataService';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { formatRelativeTime } from '../utils/helpers';
import { Bell, Megaphone, CalendarDays, Briefcase, UserPlus } from 'lucide-react';
import RoleBadge from '../components/common/RoleBadge';
import { INVITE_STATUS, ROLE_LABELS } from '../utils/constants';
import toast from 'react-hot-toast';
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
  const [invites, setInvites] = useState([]);
  const navigate = useNavigate();

  // Pending invitations addressed to my phone number
  useEffect(() => {
    if (!userData?.phone) return;
    const q = query(
      collection(db, 'invites'),
      where('phone', '==', userData.phone),
      where('status', '==', INVITE_STATUS.PENDING)
    );
    return onSnapshot(q, (snap) => {
      setInvites(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, (err) => console.error('Invites listener error:', err));
  }, [userData?.phone]);

  async function declineInvite(inviteId) {
    try {
      await updateDoc(doc(db, 'invites', inviteId), { status: INVITE_STATUS.DECLINED });
      toast.success('Invitation declined');
    } catch (error) {
      console.error('Decline invite error:', error);
      toast.error('Could not decline invitation');
    }
  }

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

      {invites.length > 0 && (
        <div className="space-y-2 mb-4">
          {invites.map((inv) => (
            <div key={inv.id} className="card border-l-4 border-l-emerald-500 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <div className="p-2 bg-emerald-50 rounded-lg">
                  <UserPlus size={18} className="text-emerald-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900">
                    {inv.inviterName} ({ROLE_LABELS[inv.inviterRole]}) added you to their community
                  </p>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className="text-xs text-gray-500">Role:</span>
                    <RoleBadge role={inv.role} />
                    <span className="text-xs text-gray-400">{formatRelativeTime(inv.createdAt)}</span>
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => navigate(`/join/${inv.id}`)} className="btn-primary text-xs px-3 py-1.5">
                  Click here to join
                </button>
                <button onClick={() => declineInvite(inv.id)} className="btn-secondary text-xs px-3 py-1.5">
                  Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {notifications.length === 0 && invites.length === 0 ? (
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
