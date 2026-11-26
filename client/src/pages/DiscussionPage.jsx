// ─────────────────────────────────────────────────────────
// General Discussion Forum
// Real-time peer-to-peer discussion forum with Firestore onSnapshot listeners.
// Features: Thread creation, reply subcollection, author badges, delete permissions,
// post reporting, and moderation queue for Faculty/HOD/Principal.
// ─────────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
import {
  appCollection as collection,
  appQuery as query,
  appWhere as where,
  appOrderBy as orderBy,
  appOnSnapshot as onSnapshot,
  appAddDoc as addDoc,
  appDoc as doc,
  appDeleteDoc as deleteDoc,
  appServerTimestamp as serverTimestamp,
  appUpdateDoc as updateDoc,
  appIncrement as increment,
  appGetDocs as getDocs,
} from '../lib/dataService';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { canModerate } from '../utils/permissions';
import { formatRelativeTime } from '../utils/helpers';
import {
  MessageSquare, Send, Trash2, Flag, AlertTriangle, ShieldAlert,
  CornerDownRight, Plus, X, CheckCircle, MessageCircle
} from 'lucide-react';
import RoleBadge from '../components/common/RoleBadge';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EmptyState from '../components/common/EmptyState';
import LoadingSpinner from '../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

export default function DiscussionPage() {
  const { userData } = useAuth();

  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [replies, setReplies] = useState([]);
  const [loadingReplies, setLoadingReplies] = useState(false);

  // New Thread form modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [postingThread, setPostingThread] = useState(false);

  // Reply input
  const [replyText, setReplyText] = useState('');
  const [postingReply, setPostingReply] = useState(false);

  // Delete confirm dialog
  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'thread'|'reply', threadId, replyId }

  // Report dialog
  const [reportTarget, setReportTarget] = useState(null); // { threadId, replyId, title }
  const [reportReason, setReportReason] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  // Moderation Queue Modal (Faculty/HOD/Principal)
  const [showModQueue, setShowModQueue] = useState(false);
  const [reports, setReports] = useState([]);
  const [loadingReports, setLoadingReports] = useState(false);

  // ── Real-time listener for threads ────────────────────
  useEffect(() => {
    if (!userData?.networkId) return;
    const q = query(collection(db, 'threads'), where('networkId', '==', userData.networkId), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setThreads(list);
      setLoading(false);
    }, (err) => {
      console.error('Threads snapshot error:', err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [userData?.networkId]);

  // ── Real-time listener for active thread's replies ────
  useEffect(() => {
    if (!activeThreadId) {
      setReplies([]);
      return;
    }

    setLoadingReplies(true);
    const q = query(
      collection(db, 'threads', activeThreadId, 'replies'),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setReplies(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoadingReplies(false);
    }, (err) => {
      console.error('Replies snapshot error:', err);
      setLoadingReplies(false);
    });

    return () => unsubscribe();
  }, [activeThreadId]);

  // ── Create New Thread ──────────────────────────────────
  async function handleCreateThread(e) {
    e.preventDefault();
    if (!newTitle.trim() || !newMessage.trim()) {
      toast.error('Please enter a title and message');
      return;
    }

    setPostingThread(true);
    try {
      const docRef = await addDoc(collection(db, 'threads'), {
        title: newTitle.trim(),
        message: newMessage.trim(),
        authorId: userData.id,
        authorName: userData.name,
        authorRole: userData.role,
        authorDepartment: userData.department,
        replyCount: 0,
        networkId: userData.networkId,
        createdAt: serverTimestamp(),
      });

      toast.success('Discussion thread started!');
      setNewTitle('');
      setNewMessage('');
      setShowNewModal(false);
      setActiveThreadId(docRef.id);
    } catch (err) {
      console.error('Create thread error:', err);
      toast.error('Failed to post thread');
    } finally {
      setPostingThread(false);
    }
  }

  // ── Post a Reply ───────────────────────────────────────
  async function handleSendReply(e) {
    e.preventDefault();
    if (!replyText.trim() || !activeThreadId) return;

    setPostingReply(true);
    try {
      await addDoc(collection(db, 'threads', activeThreadId, 'replies'), {
        message: replyText.trim(),
        authorId: userData.id,
        authorName: userData.name,
        authorRole: userData.role,
        authorDepartment: userData.department,
        createdAt: serverTimestamp(),
      });

      // Increment reply counter on the parent thread
      await updateDoc(doc(db, 'threads', activeThreadId), {
        replyCount: increment(1),
        lastActivity: serverTimestamp(),
      });

      setReplyText('');
    } catch (err) {
      console.error('Send reply error:', err);
      toast.error('Failed to send reply');
    } finally {
      setPostingReply(false);
    }
  }

  // ── Delete Thread or Reply ─────────────────────────────
  async function confirmDelete() {
    if (!deleteTarget) return;

    try {
      if (deleteTarget.type === 'thread') {
        await deleteDoc(doc(db, 'threads', deleteTarget.threadId));
        if (activeThreadId === deleteTarget.threadId) {
          setActiveThreadId(null);
        }
        toast.success('Thread deleted');
      } else if (deleteTarget.type === 'reply') {
        await deleteDoc(doc(db, 'threads', deleteTarget.threadId, 'replies', deleteTarget.replyId));
        await updateDoc(doc(db, 'threads', deleteTarget.threadId), {
          replyCount: increment(-1),
        });
        toast.success('Reply deleted');
      }
    } catch (err) {
      console.error('Delete error:', err);
      toast.error('Could not delete post');
    } finally {
      setDeleteTarget(null);
    }
  }

  // Check if current user can delete a post
  function canDeletePost(authorId) {
    if (!userData) return false;
    return userData.id === authorId || canModerate(userData.role);
  }

  // ── Submit a Report ────────────────────────────────────
  async function handleSubmitReport(e) {
    e.preventDefault();
    if (!reportReason.trim()) {
      toast.error('Please provide a reason');
      return;
    }

    setSubmittingReport(true);
    try {
      await addDoc(collection(db, 'reports'), {
        threadId: reportTarget.threadId,
        replyId: reportTarget.replyId || null,
        targetTitle: reportTarget.title || 'Discussion Post',
        reason: reportReason.trim(),
        reportedBy: userData.id,
        reportedByName: userData.name,
        status: 'pending',
        networkId: userData.networkId,
        createdAt: serverTimestamp(),
      });

      toast.success('Report submitted to faculty moderation queue.');
      setReportTarget(null);
      setReportReason('');
    } catch (err) {
      console.error('Report error:', err);
      toast.error('Failed to submit report');
    } finally {
      setSubmittingReport(false);
    }
  }

  // ── Load Moderation Queue for Staff ───────────────────
  async function openModerationQueue() {
    setShowModQueue(true);
    setLoadingReports(true);
    try {
      const q = query(collection(db, 'reports'), where('networkId', '==', userData.networkId), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      setReports(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
      console.error('Load reports error:', err);
    } finally {
      setLoadingReports(false);
    }
  }

  async function dismissReport(reportId) {
    try {
      await deleteDoc(doc(db, 'reports', reportId));
      setReports(prev => prev.filter(r => r.id !== reportId));
      toast.success('Report dismissed');
    } catch (err) {
      toast.error('Failed to dismiss');
    }
  }

  if (loading) return <LoadingSpinner size="lg" className="py-24" />;

  return (
    <div className="page-container animate-fade-in space-y-4">
      {/* Header bar */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <MessageSquare size={22} className="text-indigo-600" />
            <h1 className="section-heading mb-0">General Discussion</h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Connect, share campus tips, and discuss academic topics with peers and faculty.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canModerate(userData?.role) && (
            <button
              onClick={openModerationQueue}
              className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5 text-amber-700 border-amber-200 hover:bg-amber-50"
              title="Review reported content"
            >
              <ShieldAlert size={14} className="text-amber-600" />
              Mod Queue
            </button>
          )}

          <button
            onClick={() => setShowNewModal(true)}
            className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 shadow"
          >
            <Plus size={16} /> New Thread
          </button>
        </div>
      </div>

      {/* ── Main Two-Column or Stacked View ─────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Thread List Column */}
        <div className={`${activeThreadId ? 'hidden lg:block lg:col-span-5' : 'col-span-12'} space-y-3`}>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 px-1">
            <span>Recent Discussions ({threads.length})</span>
            <span className="flex items-center gap-1 text-[11px] text-emerald-600">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Live Sync
            </span>
          </div>

          {threads.length === 0 ? (
            <EmptyState
              icon={MessageCircle}
              title="No discussion threads yet"
              description="Be the first to start a conversation in the college forum!"
              action={
                <button
                  onClick={() => setShowNewModal(true)}
                  className="btn-primary text-xs flex items-center gap-1"
                >
                  <Plus size={14} /> Start Thread
                </button>
              }
            />
          ) : (
            threads.map((t) => {
              const isSelected = activeThreadId === t.id;
              return (
                <div
                  key={t.id}
                  onClick={() => setActiveThreadId(t.id)}
                  className={`card p-4 cursor-pointer transition border border-slate-200/90 hover:border-indigo-400 hover:shadow-sm ${
                    isSelected ? 'ring-2 ring-indigo-600 bg-indigo-50/20' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h3 className="font-bold text-slate-900 text-sm line-clamp-1">
                      {t.title}
                    </h3>
                    <span className="badge bg-slate-100 text-slate-600 text-[10px] flex-shrink-0">
                      {t.replyCount || 0} replies
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2 mb-3">
                    {t.message}
                  </p>

                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-slate-700">{t.authorName}</span>
                      <RoleBadge role={t.authorRole} />
                    </div>
                    <span>{formatRelativeTime(t.createdAt)}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Thread Details & Replies Column */}
        {activeThreadId ? (
          <div className="col-span-12 lg:col-span-7 space-y-3">
            {/* Active Thread Card */}
            {(() => {
              const thread = threads.find(t => t.id === activeThreadId);
              if (!thread) return null;

              return (
                <div className="card p-5 border-slate-200 shadow-sm space-y-4">
                  {/* Top Bar with back button on mobile */}
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => setActiveThreadId(null)}
                      className="lg:hidden text-xs text-indigo-600 font-semibold flex items-center gap-1"
                    >
                      ← Back to All Threads
                    </button>
                    <span className="text-[11px] text-slate-400 ml-auto">
                      {formatRelativeTime(thread.createdAt)}
                    </span>
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-slate-900 mb-2">{thread.title}</h2>
                    <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                      {thread.message}
                    </p>
                  </div>

                  {/* Author meta & actions */}
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-xs">
                        {thread.authorName?.charAt(0) || 'U'}
                      </div>
                      <div>
                        <span className="font-semibold text-slate-800 block leading-tight">{thread.authorName}</span>
                        <span className="text-[10px] text-slate-400">{thread.authorDepartment}</span>
                      </div>
                      <RoleBadge role={thread.authorRole} />
                    </div>

                    <div className="flex items-center gap-1">
                      {/* Report button */}
                      <button
                        onClick={() => setReportTarget({ threadId: thread.id, title: thread.title })}
                        className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded"
                        title="Report this post"
                      >
                        <Flag size={14} />
                      </button>

                      {/* Delete button */}
                      {canDeletePost(thread.authorId) && (
                        <button
                          onClick={() => setDeleteTarget({ type: 'thread', threadId: thread.id })}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded"
                          title="Delete thread"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* ── Replies Section ────────────────────────────── */}
                  <div className="space-y-3 pt-3 border-t border-slate-200">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Replies ({replies.length})
                    </h4>

                    {loadingReplies ? (
                      <LoadingSpinner size="sm" className="py-4" />
                    ) : replies.length === 0 ? (
                      <div className="p-4 bg-slate-50 text-center rounded-xl text-xs text-slate-400">
                        No replies yet. Be the first to share your thoughts!
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                        {replies.map((reply) => (
                          <div
                            key={reply.id}
                            className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1.5 text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-slate-800">{reply.authorName}</span>
                                <RoleBadge role={reply.authorRole} />
                              </div>
                              <div className="flex items-center gap-1">
                                <span className="text-[10px] text-slate-400">
                                  {formatRelativeTime(reply.createdAt)}
                                </span>
                                {canDeletePost(reply.authorId) && (
                                  <button
                                    onClick={() => setDeleteTarget({
                                      type: 'reply',
                                      threadId: thread.id,
                                      replyId: reply.id,
                                    })}
                                    className="p-1 text-slate-400 hover:text-rose-600 rounded"
                                    title="Delete reply"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            </div>

                            <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                              {reply.message}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Reply Input Form */}
                    <form onSubmit={handleSendReply} className="flex gap-2 pt-2">
                      <input
                        type="text"
                        placeholder="Type your response to the forum..."
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        className="input text-xs"
                      />
                      <button
                        type="submit"
                        disabled={postingReply || !replyText.trim()}
                        className="btn-primary flex items-center justify-center px-4 flex-shrink-0"
                      >
                        {postingReply ? (
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Send size={14} />
                        )}
                      </button>
                    </form>
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          <div className="hidden lg:flex lg:col-span-7 card p-12 items-center justify-center text-center text-slate-400 border-dashed border-2">
            <div>
              <MessageSquare size={48} className="mx-auto mb-2 opacity-30 text-indigo-500" />
              <p className="text-sm font-medium text-slate-600">Select a discussion thread</p>
              <p className="text-xs mt-1 text-slate-400">Read community posts or start a new topic.</p>
            </div>
          </div>
        )}
      </div>

      {/* ── New Thread Modal ──────────────────────────────── */}
      <Modal
        open={showNewModal}
        onClose={() => setShowNewModal(false)}
        title="Start a New Discussion"
      >
        <form onSubmit={handleCreateThread} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Discussion Title *
            </label>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Best resources for Semester 6 DBMS lab exams"
              className="input text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Initial Message / Question *
            </label>
            <textarea
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Provide background context or question for your college peers..."
              className="input min-h-[120px] text-sm"
              required
            />
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 bg-slate-50 p-2.5 rounded-lg">
            <span>Posting as: <strong className="text-slate-800">{userData?.name}</strong></span>
            <RoleBadge role={userData?.role} />
          </div>

          <button
            type="submit"
            disabled={postingThread}
            className="btn-primary w-full py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            {postingThread ? 'Publishing...' : 'Publish Thread'}
          </button>
        </form>
      </Modal>

      {/* ── Report Dialog ─────────────────────────────────── */}
      <Modal
        open={!!reportTarget}
        onClose={() => setReportTarget(null)}
        title="Report Content to Moderators"
      >
        <form onSubmit={handleSubmitReport} className="space-y-4">
          <p className="text-xs text-slate-600">
            Reporting: <strong className="text-slate-800">{reportTarget?.title}</strong>
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Reason for reporting *
            </label>
            <textarea
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Explain why this content violates college policies (spam, offensive, misinformation)..."
              className="input min-h-[80px] text-xs"
              required
            />
          </div>

          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setReportTarget(null)}
              className="btn-secondary text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingReport}
              className="btn-danger text-xs flex items-center gap-1"
            >
              <Flag size={12} /> Submit Report
            </button>
          </div>
        </form>
      </Modal>

      {/* ── Moderation Queue Modal (Staff only) ────────────── */}
      <Modal
        open={showModQueue}
        onClose={() => setShowModQueue(false)}
        title="Faculty Moderation Queue"
        maxWidth="max-w-xl"
      >
        {loadingReports ? (
          <LoadingSpinner size="md" />
        ) : reports.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            <CheckCircle size={32} className="mx-auto mb-2 text-emerald-500 opacity-80" />
            <p className="font-semibold text-slate-700">Moderation Queue Clear</p>
            <p className="mt-1">No reported posts pending review.</p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[400px] overflow-y-auto">
            {reports.map((r) => (
              <div key={r.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-bold text-slate-800">{r.targetTitle}</span>
                    <p className="text-[11px] text-slate-500">Reported by: {r.reportedByName}</p>
                  </div>
                  <span className="badge bg-amber-100 text-amber-800 text-[10px]">
                    Pending Review
                  </span>
                </div>

                <div className="p-2 bg-amber-50/70 rounded border border-amber-200 text-amber-900 text-[11px]">
                  <strong>Reason:</strong> {r.reason}
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    onClick={() => dismissReport(r.id)}
                    className="btn-secondary text-[11px] py-1 px-3"
                  >
                    Dismiss Report
                  </button>
                  <button
                    onClick={() => {
                      dismissReport(r.id);
                      setDeleteTarget({ type: 'thread', threadId: r.threadId });
                    }}
                    className="btn-danger text-[11px] py-1 px-3"
                  >
                    Delete Content
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title={`Delete ${deleteTarget?.type === 'thread' ? 'Thread' : 'Reply'}?`}
        message="This action cannot be undone and will permanently remove this contribution."
      />
    </div>
  );
}

