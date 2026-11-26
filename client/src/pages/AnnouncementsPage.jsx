// ─────────────────────────────────────────────────────────
// Announcements Page
// View and create announcements with department filtering
// ─────────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
import {
  appCollection as collection,
  appQuery as query,
  appWhere as where,
  appOrderBy as orderBy,
  appOnSnapshot as onSnapshot,
  appAddDoc as addDoc,
  appServerTimestamp as serverTimestamp,
  appGetDocs as getDocs,
} from '../lib/dataService';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { DEPARTMENTS, ALL_DEPARTMENTS, ROLE_LABELS } from '../utils/constants';
import { canPostAnnouncement, canTargetAllDepartments } from '../utils/permissions';
import { formatRelativeTime } from '../utils/helpers';
import { Plus, Pin, Megaphone } from 'lucide-react';
import Modal from '../components/common/Modal';
import RoleBadge from '../components/common/RoleBadge';
import EmptyState from '../components/common/EmptyState';
import LoadingSpinner from '../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

export default function AnnouncementsPage() {
  const { userData } = useAuth();
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // 'all' means show All Depts + user's dept
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [target, setTarget] = useState('');
  const [important, setImportant] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Build filter chips
  const filterOptions = [
    { value: 'all', label: 'All' },
    { value: ALL_DEPARTMENTS, label: 'All Departments' },
    ...DEPARTMENTS.map((d) => ({ value: d, label: d })),
  ];

  // ── Real-time listener for announcements ──────────────
  useEffect(() => {
    if (!userData) return;

    let q;
    if (filter === 'all') {
      // Show All Departments + user's own department
      q = query(collection(db, 'announcements'), where('networkId', '==', userData.networkId), orderBy('createdAt', 'desc'));
    } else {
      q = query(
        collection(db, 'announcements'),
        where('networkId', '==', userData.networkId),
        where('target', '==', filter),
        orderBy('createdAt', 'desc')
      );
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      let docs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));

      // If "all" filter, show only All Departments + own department
      if (filter === 'all') {
        docs = docs.filter(
          (a) => a.target === ALL_DEPARTMENTS || a.target === userData.department
        );
      }

      // Sort: important first, then by date
      docs.sort((a, b) => {
        if (a.important && !b.important) return -1;
        if (!a.important && b.important) return 1;
        return 0; // Already ordered by createdAt desc from Firestore
      });

      setAnnouncements(docs);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [userData, filter]);

  // ── Post announcement ─────────────────────────────────
  async function handlePost(e) {
    e.preventDefault();

    if (!title.trim() || !message.trim() || !target) {
      toast.error('Please fill in all fields');
      return;
    }

    setSubmitting(true);
    try {
      // Create announcement
      await addDoc(collection(db, 'announcements'), {
        title: title.trim(),
        message: message.trim(),
        target,
        important,
        postedBy: userData.id,
        postedByName: userData.name,
        postedByRole: userData.role,
        department: userData.department,
        networkId: userData.networkId,
        createdAt: serverTimestamp(),
      });

      // Create notification for targeted users (members of this network only)
      let targetUsers = [];
      if (target === ALL_DEPARTMENTS) {
        const usersSnap = await getDocs(query(collection(db, 'users'), where('networkId', '==', userData.networkId)));
        targetUsers = usersSnap.docs.map((d) => d.id);
      } else {
        const q = query(collection(db, 'users'), where('networkId', '==', userData.networkId), where('department', '==', target));
        const usersSnap = await getDocs(q);
        targetUsers = usersSnap.docs.map((d) => d.id);
      }

      if (targetUsers.length > 0) {
        await addDoc(collection(db, 'notifications'), {
          title: `📢 ${title.trim()}`,
          message: message.trim().substring(0, 100),
          type: 'announcement',
          targetUsers,
          networkId: userData.networkId,
          read: false,
          createdAt: serverTimestamp(),
        });
      }

      toast.success('Announcement posted!');
      setTitle('');
      setMessage('');
      setTarget('');
      setImportant(false);
      setShowForm(false);
    } catch (error) {
      console.error('Post error:', error);
      toast.error('Failed to post announcement');
    } finally {
      setSubmitting(false);
    }
  }

  // Available targets for current user
  function getTargets() {
    const targets = [];
    if (canTargetAllDepartments(userData?.role)) {
      targets.push(ALL_DEPARTMENTS);
      DEPARTMENTS.forEach((d) => targets.push(d));
    } else {
      targets.push(userData?.department);
    }
    return targets;
  }

  if (loading) return <LoadingSpinner />;

  return (
    <div className="page-container animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h1 className="section-heading mb-0">Announcements</h1>
        {canPostAnnouncement(userData?.role) && (
          <button
            onClick={() => setShowForm(true)}
            className="btn-primary flex items-center gap-1.5 text-sm"
          >
            <Plus size={16} />
            New
          </button>
        )}
      </div>

      {/* Filter chips */}
      <div className="flex gap-2 overflow-x-auto pb-3 mb-4 scrollbar-hide">
        {filterOptions.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => setFilter(value)}
            className={`flex-shrink-0 ${
              filter === value ? 'chip-active' : 'chip-inactive'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Announcements list */}
      {announcements.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No announcements"
          description="No announcements to show for this filter."
        />
      ) : (
        <div className="space-y-3">
          {announcements.map((ann) => (
            <div
              key={ann.id}
              className={`card animate-fade-in ${
                ann.important ? 'border-l-4 border-l-red-500' : ''
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  {ann.important && (
                    <span className="badge-important flex items-center gap-1">
                      <Pin size={12} />
                      Important
                    </span>
                  )}
                  <span className="text-xs text-gray-400 bg-gray-50 px-2 py-0.5 rounded-full">
                    {ann.target}
                  </span>
                </div>
              </div>

              <h3 className="font-semibold text-gray-900 mb-1">{ann.title}</h3>
              <p className="text-sm text-gray-600 whitespace-pre-wrap mb-3">{ann.message}</p>

              <div className="flex items-center gap-2 text-xs text-gray-400">
                <span className="font-medium text-gray-500">{ann.postedByName}</span>
                <RoleBadge role={ann.postedByRole} />
                <span>•</span>
                <span>{formatRelativeTime(ann.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Announcement Modal */}
      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title="New Announcement"
      >
        <form onSubmit={handlePost} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Announcement title"
              className="input"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your announcement..."
              className="input min-h-[100px]"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Target</label>
            <select
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="input"
              required
            >
              <option value="">Select target audience</option>
              {getTargets().map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="important"
              checked={important}
              onChange={(e) => setImportant(e.target.checked)}
              className="w-4 h-4 text-indigo-600 rounded"
            />
            <label htmlFor="important" className="text-sm text-gray-700">
              Mark as Important (pinned to top)
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            {submitting ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              'Post Announcement'
            )}
          </button>
        </form>
      </Modal>
    </div>
  );
}
