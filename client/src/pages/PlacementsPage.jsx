// ─────────────────────────────────────────────────────────
// Placement & Training Hub
// Hub for campus drives, interview preparation resources, and training workshops.
// Permissions: Faculty, HOD, Principal can post updates.
// Students can view posts and mark "Interested" on campus drives.
// Posters can view the list of interested students per drive.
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
  appUpdateDoc as updateDoc,
  appServerTimestamp as serverTimestamp,
  appGetDocs as getDocs,
  appArrayUnion as arrayUnion,
  appArrayRemove as arrayRemove,
} from '../lib/dataService';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { canPostPlacement } from '../utils/permissions';
import { PLACEMENT_TYPES } from '../utils/constants';
import { formatDateTime, formatRelativeTime } from '../utils/helpers';
import {
  Briefcase, BookOpen, GraduationCap, Plus, ExternalLink,
  Users, CheckCircle2, Calendar, Building, Sparkles, UserCheck, X
} from 'lucide-react';
import RoleBadge from '../components/common/RoleBadge';
import Modal from '../components/common/Modal';
import EmptyState from '../components/common/EmptyState';
import LoadingSpinner from '../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

export default function PlacementsPage() {
  const { userData } = useAuth();

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('drive'); // 'drive', 'preparation', 'training'
  const [showNewModal, setShowNewModal] = useState(false);
  const [viewingInterestedDrive, setViewingInterestedDrive] = useState(null);

  // Form State
  const [postType, setPostType] = useState('drive');
  const [formData, setFormData] = useState({
    title: '',
    company: '',
    role: '',
    eligibility: '',
    driveDate: '',
    applyUrl: '',
    resourceCategory: 'Aptitude & Reasoning',
    trainingSpeaker: '',
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);

  // ── Real-time listener for placement posts ────────────
  useEffect(() => {
    if (!userData?.networkId) return;
    const q = query(collection(db, 'placementPosts'), where('networkId', '==', userData.networkId), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setPosts(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, (err) => {
      console.error('Placements snapshot error:', err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [userData?.networkId]);

  // Filter posts by active tab
  const filteredPosts = posts.filter(p => p.type === activeTab);

  // ── Toggle "Interested" for a student ─────────────────
  async function toggleInterested(post) {
    if (!userData || userData.role !== 'student') return;

    const postRef = doc(db, 'placementPosts', post.id);
    const interestedList = post.interestedUsers || [];
    const alreadyInterested = interestedList.some(u => u.userId === userData.id);

    try {
      if (alreadyInterested) {
        // Remove from interested list
        const updated = interestedList.filter(u => u.userId !== userData.id);
        await updateDoc(postRef, {
          interestedUsers: updated,
          interestedCount: Math.max(0, (post.interestedCount || 1) - 1),
        });
        toast.success('Removed from interested list');
      } else {
        // Add student entry
        const userEntry = {
          userId: userData.id,
          userName: userData.name,
          userEmail: userData.email,
          userDepartment: userData.department,
          markedAt: new Date().toISOString(),
        };
        await updateDoc(postRef, {
          interestedUsers: arrayUnion(userEntry),
          interestedCount: (post.interestedCount || 0) + 1,
        });
        toast.success('Marked as Interested! The placement cell has been notified.');
      }
    } catch (err) {
      console.error('Error toggling interest:', err);
      toast.error('Failed to update interest');
    }
  }

  // ── Create New Placement Post ─────────────────────────
  async function handleCreatePost(e) {
    e.preventDefault();
    setSubmitting(true);

    try {
      const payload = {
        type: postType,
        postedBy: userData.id,
        postedByName: userData.name,
        postedByRole: userData.role,
        department: userData.department,
        networkId: userData.networkId,
        createdAt: serverTimestamp(),
        interestedUsers: [],
        interestedCount: 0,
      };

      if (postType === 'drive') {
        if (!formData.company || !formData.role) {
          toast.error('Company and Role are required');
          setSubmitting(false);
          return;
        }
        payload.title = `${formData.company} Campus Recruitment — ${formData.role}`;
        payload.company = formData.company.trim();
        payload.role = formData.role.trim();
        payload.eligibility = formData.eligibility.trim();
        payload.driveDate = formData.driveDate;
        payload.applyUrl = formData.applyUrl.trim();
        payload.description = formData.description.trim();
      } else if (postType === 'preparation') {
        if (!formData.title || !formData.applyUrl) {
          toast.error('Title and Link are required');
          setSubmitting(false);
          return;
        }
        payload.title = formData.title.trim();
        payload.category = formData.resourceCategory;
        payload.applyUrl = formData.applyUrl.trim();
        payload.description = formData.description.trim();
      } else if (postType === 'training') {
        if (!formData.title) {
          toast.error('Training session topic is required');
          setSubmitting(false);
          return;
        }
        payload.title = formData.title.trim();
        payload.speaker = formData.trainingSpeaker.trim();
        payload.driveDate = formData.driveDate;
        payload.applyUrl = formData.applyUrl.trim();
        payload.description = formData.description.trim();
      }

      // Add to Firestore
      await addDoc(collection(db, 'placementPosts'), payload);

      // Trigger notification if it was a drive
      if (postType === 'drive') {
        const usersSnap = await getDocs(collection(db, 'users'));
        const allUserIds = usersSnap.docs.map(d => d.id);

        if (allUserIds.length > 0) {
          await addDoc(collection(db, 'notifications'), {
            title: `🚀 New Placement Drive: ${payload.company}`,
            message: `Hiring for ${payload.role}. Eligibility: ${payload.eligibility || 'Check portal'}.`,
            type: 'placement',
            targetUsers: allUserIds,
            read: false,
            createdAt: serverTimestamp(),
          });
        }
      }

      toast.success(`${postType.toUpperCase()} notice published successfully!`);
      resetForm();
    } catch (err) {
      console.error('Error creating placement post:', err);
      toast.error('Failed to post placement update');
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    setFormData({
      title: '', company: '', role: '', eligibility: '',
      driveDate: '', applyUrl: '', resourceCategory: 'Aptitude & Reasoning',
      trainingSpeaker: '', description: '',
    });
    setShowNewModal(false);
  }

  if (loading) return <LoadingSpinner size="lg" className="py-24" />;

  return (
    <div className="page-container animate-fade-in space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Briefcase size={22} className="text-teal-600" />
            <h1 className="section-heading mb-0">Placement & Training Hub</h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Verified campus recruitment drives, interview prep resources, and career training sessions.
          </p>
        </div>

        {canPostPlacement(userData?.role) && (
          <button
            onClick={() => { setShowNewModal(true); setPostType(activeTab); }}
            className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 shadow"
          >
            <Plus size={16} /> Post Opportunity
          </button>
        )}
      </div>

      {/* ── Category Filter Tabs ───────────────────────────── */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveTab('drive')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition -mb-px ${
            activeTab === 'drive'
              ? 'border-teal-600 text-teal-700'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Building size={16} />
          Campus Drives ({posts.filter(p => p.type === 'drive').length})
        </button>

        <button
          onClick={() => setActiveTab('preparation')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition -mb-px ${
            activeTab === 'preparation'
              ? 'border-teal-600 text-teal-700'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <BookOpen size={16} />
          Preparation Resources ({posts.filter(p => p.type === 'preparation').length})
        </button>

        <button
          onClick={() => setActiveTab('training')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition -mb-px ${
            activeTab === 'training'
              ? 'border-teal-600 text-teal-700'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <GraduationCap size={16} />
          Training Sessions ({posts.filter(p => p.type === 'training').length})
        </button>
      </div>

      {/* ── Posts Feed ─────────────────────────────────────── */}
      {filteredPosts.length === 0 ? (
        <EmptyState
          icon={activeTab === 'drive' ? Building : activeTab === 'preparation' ? BookOpen : GraduationCap}
          title={`No ${activeTab} updates yet`}
          description="Check back soon for new opportunities published by the Training & Placement cell."
        />
      ) : (
        <div className="space-y-3">
          {filteredPosts.map((post) => {
            const isStudent = userData?.role === 'student';
            const interestedList = post.interestedUsers || [];
            const isUserInterested = interestedList.some(u => u.userId === userData?.id);

            return (
              <div key={post.id} className="card p-5 border-slate-200 shadow-sm space-y-3">
                {/* Title & Badge */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="badge bg-teal-50 text-teal-800 text-[11px] font-bold uppercase tracking-wider">
                        {post.type}
                      </span>
                      {post.company && (
                        <span className="text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                          {post.company}
                        </span>
                      )}
                      {post.category && (
                        <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                          {post.category}
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">{post.title}</h3>
                  </div>

                  {/* Interested count pill / button */}
                  {post.type === 'drive' && (
                    <div className="flex items-center gap-2 self-start">
                      {isStudent && (
                        <button
                          onClick={() => toggleInterested(post)}
                          className={`text-xs px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition ${
                            isUserInterested
                              ? 'bg-emerald-600 text-white shadow'
                              : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                          }`}
                        >
                          <CheckCircle2 size={14} />
                          {isUserInterested ? '✓ Interested' : 'Mark Interested'}
                        </button>
                      )}

                      {/* Poster / Staff view interested students */}
                      {canPostPlacement(userData?.role) && (
                        <button
                          onClick={() => setViewingInterestedDrive(post)}
                          className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium flex items-center gap-1"
                          title="View registered student applicants"
                        >
                          <Users size={14} className="text-slate-500" />
                          <span>{post.interestedCount || 0} Interested</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Specific Meta */}
                {post.type === 'drive' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Role Profile</span>
                      <span className="font-semibold text-slate-800">{post.role}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Eligibility Criteria</span>
                      <span className="font-semibold text-slate-800">{post.eligibility || 'Check link'}</span>
                    </div>
                    {post.driveDate && (
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Drive Date</span>
                        <span className="font-semibold text-slate-800">{post.driveDate}</span>
                      </div>
                    )}
                  </div>
                )}

                {post.type === 'training' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
                    {post.speaker && (
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Guest Speaker / Trainer</span>
                        <span className="font-semibold text-slate-800">{post.speaker}</span>
                      </div>
                    )}
                    {post.driveDate && (
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Schedule</span>
                        <span className="font-semibold text-slate-800">{post.driveDate}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Description */}
                {post.description && (
                  <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">
                    {post.description}
                  </p>
                )}

                {/* Footer action link + poster info */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                  <div className="flex items-center gap-2 text-slate-400 text-[11px]">
                    <span>Posted by: <strong className="text-slate-700">{post.postedByName}</strong></span>
                    <RoleBadge role={post.postedByRole} />
                    <span>•</span>
                    <span>{formatRelativeTime(post.createdAt)}</span>
                  </div>

                  {post.applyUrl && (
                    <a
                      href={post.applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800"
                    >
                      <span>{post.type === 'drive' ? 'Apply Now' : 'Open Resource'}</span>
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── New Opportunity Modal ──────────────────────────── */}
      <Modal
        open={showNewModal}
        onClose={resetForm}
        title="Publish Placement & Career Update"
      >
        <form onSubmit={handleCreatePost} className="space-y-3.5">
          {/* Post Type Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Announcement Type *
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPostType('drive')}
                className={`py-2 text-xs font-semibold rounded-lg border transition ${
                  postType === 'drive' ? 'bg-teal-50 border-teal-600 text-teal-800' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Campus Drive
              </button>
              <button
                type="button"
                onClick={() => setPostType('preparation')}
                className={`py-2 text-xs font-semibold rounded-lg border transition ${
                  postType === 'preparation' ? 'bg-teal-50 border-teal-600 text-teal-800' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Preparation
              </button>
              <button
                type="button"
                onClick={() => setPostType('training')}
                className={`py-2 text-xs font-semibold rounded-lg border transition ${
                  postType === 'training' ? 'bg-teal-50 border-teal-600 text-teal-800' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Training
              </button>
            </div>
          </div>

          {/* Drive Specific Fields */}
          {postType === 'drive' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name *</label>
                  <input
                    type="text"
                    value={formData.company}
                    onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                    placeholder="e.g. Google, TCS, Infosys"
                    className="input text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Job Role *</label>
                  <input
                    type="text"
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    placeholder="e.g. Software Engineer"
                    className="input text-xs"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Eligibility Criteria</label>
                <input
                  type="text"
                  value={formData.eligibility}
                  onChange={(e) => setFormData({ ...formData, eligibility: e.target.value })}
                  placeholder="e.g. B.Tech CS/IT with CGPA >= 7.5, No active backlogs"
                  className="input text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Drive Schedule / Date</label>
                <input
                  type="text"
                  value={formData.driveDate}
                  onChange={(e) => setFormData({ ...formData, driveDate: e.target.value })}
                  placeholder="e.g. Nov 15, 2026 at 9:00 AM (Auditorium)"
                  className="input text-xs"
                />
              </div>
            </>
          )}

          {/* Preparation Resource Fields */}
          {postType === 'preparation' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Resource Title *</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Top 100 LeetCode Patterns & DSA Roadmap"
                  className="input text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={formData.resourceCategory}
                  onChange={(e) => setFormData({ ...formData, resourceCategory: e.target.value })}
                  className="input text-xs"
                >
                  <option value="Aptitude & Reasoning">Aptitude & Reasoning</option>
                  <option value="Data Structures & Algorithms">Data Structures & Algorithms</option>
                  <option value="System Design">System Design</option>
                  <option value="HR & Behavioral Interview">HR & Behavioral Interview</option>
                  <option value="Core CS (OS, DBMS, CN)">Core CS (OS, DBMS, CN)</option>
                </select>
              </div>
            </>
          )}

          {/* Training Session Fields */}
          {postType === 'training' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Workshop / Training Topic *</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. AI & Cloud Architecture Masterclass"
                  className="input text-xs"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Trainer / Key Speaker</label>
                  <input
                    type="text"
                    value={formData.trainingSpeaker}
                    onChange={(e) => setFormData({ ...formData, trainingSpeaker: e.target.value })}
                    placeholder="e.g. Dr. K. Mehta (Industry Specialist)"
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Session Timing</label>
                  <input
                    type="text"
                    value={formData.driveDate}
                    onChange={(e) => setFormData({ ...formData, driveDate: e.target.value })}
                    placeholder="e.g. Saturday 10:00 AM - 1:00 PM"
                    className="input text-xs"
                  />
                </div>
              </div>
            </>
          )}

          {/* Common Apply / Resource Link */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Application / Resource / Registration Link
            </label>
            <input
              type="url"
              value={formData.applyUrl}
              onChange={(e) => setFormData({ ...formData, applyUrl: e.target.value })}
              placeholder="https://..."
              className="input text-xs"
            />
          </div>

          {/* Common Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description & Instructions</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Provide specific notes or preparation guidelines..."
              className="input min-h-[80px] text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full py-2.5 text-xs font-semibold bg-teal-600 hover:bg-teal-700"
          >
            {submitting ? 'Publishing...' : 'Publish Update'}
          </button>
        </form>
      </Modal>

      {/* ── Interested Students Modal (For Posters) ──────────── */}
      <Modal
        open={!!viewingInterestedDrive}
        onClose={() => setViewingInterestedDrive(null)}
        title="Interested Students Roster"
      >
        {viewingInterestedDrive && (
          <div className="space-y-3">
            <div className="p-3 bg-teal-50 rounded-xl text-xs text-teal-900 border border-teal-200">
              <p className="font-bold">{viewingInterestedDrive.title}</p>
              <p className="text-[11px] text-teal-700 mt-0.5">
                Total Interested: {viewingInterestedDrive.interestedUsers?.length || 0} students
              </p>
            </div>

            {(!viewingInterestedDrive.interestedUsers || viewingInterestedDrive.interestedUsers.length === 0) ? (
              <p className="text-center py-6 text-xs text-slate-400">
                No students have marked interest on this drive yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {viewingInterestedDrive.interestedUsers.map((stu, i) => (
                  <div key={i} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-slate-800">{stu.userName}</p>
                      <p className="text-[11px] text-slate-500">{stu.userEmail}</p>
                    </div>
                    <span className="badge bg-indigo-50 text-indigo-700 font-semibold text-[10px]">
                      {stu.userDepartment}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

