// ─────────────────────────────────────────────────────────
// Add Members Page
// Grow your private network by inviting people by phone number.
// The role list depends on who is adding:
//   Principal → HOD, Faculty/Staff, Student
//   HOD       → Faculty/Staff, Student
//   Faculty   → Student
//   Student   → (cannot add members; route is blocked)
// ─────────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
import { UserPlus, Users, Send, Clock, CheckCircle2, XCircle, RotateCw, ShieldCheck } from 'lucide-react';
import {
  appCollection as collection,
  appQuery as query,
  appWhere as where,
  appOnSnapshot as onSnapshot,
} from '../lib/dataService';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { createInvite, cancelInvite, sendInviteSms } from '../lib/inviteService';
import { getInvitableRoles } from '../utils/permissions';
import {
  DEPARTMENTS, ROLES, ROLE_LABELS, INVITE_ROLE_LABELS, INVITE_STATUS, ALL_DEPARTMENTS,
} from '../utils/constants';
import { isValidPhone, normalizePhone, formatRelativeTime } from '../utils/helpers';
import RoleBadge from '../components/common/RoleBadge';
import EmptyState from '../components/common/EmptyState';
import InviteShareModal from '../components/members/InviteShareModal';
import toast from 'react-hot-toast';

const STATUS_STYLES = {
  pending: { icon: Clock, label: 'Pending', className: 'bg-amber-100 text-amber-800' },
  accepted: { icon: CheckCircle2, label: 'Joined', className: 'bg-emerald-100 text-emerald-700' },
  cancelled: { icon: XCircle, label: 'Cancelled', className: 'bg-gray-100 text-gray-600' },
  declined: { icon: XCircle, label: 'Declined', className: 'bg-rose-100 text-rose-700' },
};

function byNewest(a, b) {
  const ta = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt || 0);
  const tb = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt || 0);
  return tb - ta;
}

export default function MembersPage() {
  const { userData } = useAuth();
  const invitableRoles = getInvitableRoles(userData?.role);
  const isPrincipal = userData?.role === ROLES.PRINCIPAL;
  // HOD / faculty invite into their own department; principal picks one
  const ownDepartment = userData?.department && userData.department !== ALL_DEPARTMENTS
    ? userData.department
    : DEPARTMENTS[0];

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState(invitableRoles[0] || '');
  const [department, setDepartment] = useState(ownDepartment);
  const [submitting, setSubmitting] = useState(false);

  const [members, setMembers] = useState([]);
  const [invites, setInvites] = useState([]);
  const [tab, setTab] = useState('invites');

  const [shareState, setShareState] = useState(null); // { invite, smsResult }
  const [resendingId, setResendingId] = useState(null);

  // ── Live network members ──────────────────────────────
  useEffect(() => {
    if (!userData?.networkId) return;
    const q = query(collection(db, 'users'), where('networkId', '==', userData.networkId));
    return onSnapshot(q, (snap) => {
      setMembers(snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.name || '').localeCompare(b.name || '')));
    }, (err) => console.error('Members listener error:', err));
  }, [userData?.networkId]);

  // ── Live invitations I sent ───────────────────────────
  useEffect(() => {
    if (!userData?.id) return;
    const q = query(collection(db, 'invites'), where('invitedBy', '==', userData.id));
    return onSnapshot(q, (snap) => {
      setInvites(snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(byNewest));
    }, (err) => console.error('Invites listener error:', err));
  }, [userData?.id]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!isValidPhone(phone)) {
      toast.error('Please enter a valid phone number');
      return;
    }
    if (!invitableRoles.includes(role)) {
      toast.error('Please select a role');
      return;
    }

    setSubmitting(true);
    try {
      const { invite, reused } = await createInvite(userData, {
        phone: normalizePhone(phone),
        role,
        department: isPrincipal ? department : ownDepartment,
        name: name.trim(),
      });
      const smsResult = await sendInviteSms(invite.id);
      setShareState({ invite, smsResult });
      toast.success(reused ? 'Invitation updated' : 'Invitation created');
      setName('');
      setPhone('');
    } catch (err) {
      console.error('Create invite error:', err);
      toast.error(err.message || 'Could not create invitation');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend(invite) {
    setResendingId(invite.id);
    const smsResult = await sendInviteSms(invite.id);
    setResendingId(null);
    setShareState({ invite, smsResult });
  }

  async function handleCancel(invite) {
    try {
      await cancelInvite(invite.id);
      toast.success('Invitation cancelled');
    } catch (err) {
      console.error('Cancel invite error:', err);
      toast.error('Could not cancel invitation');
    }
  }

  const pendingCount = invites.filter((i) => i.status === INVITE_STATUS.PENDING).length;

  return (
    <div className="page-container animate-fade-in space-y-5">
      <div>
        <h1 className="section-heading mb-1">Add Members</h1>
        <p className="text-sm text-gray-500">
          Only people in your network can see its announcements, events, discussions and placement posts.
        </p>
      </div>

      {/* ── Invite form ─────────────────────────────────── */}
      <form onSubmit={handleSubmit} className="card space-y-4">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-indigo-50 rounded-lg">
            <UserPlus size={18} className="text-indigo-600" />
          </div>
          <div>
            <p className="font-semibold text-gray-900 text-sm">Invite by phone number</p>
            <p className="text-xs text-gray-500">
              As {ROLE_LABELS[userData?.role]}, you can add:{' '}
              {invitableRoles.map((r) => INVITE_ROLE_LABELS[r]).join(', ')}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="98765 43210"
              className="input"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Name <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Bob"
              className="input"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
            <select value={role} onChange={(e) => setRole(e.target.value)} className="input" required>
              {invitableRoles.map((r) => (
                <option key={r} value={r}>{INVITE_ROLE_LABELS[r]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
            {isPrincipal ? (
              <select value={department} onChange={(e) => setDepartment(e.target.value)} className="input" required>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            ) : (
              <input value={ownDepartment} className="input bg-gray-50 text-gray-500" disabled />
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="btn-primary w-full sm:w-auto flex items-center justify-center gap-2"
        >
          {submitting ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <Send size={16} />
              Send Invitation
            </>
          )}
        </button>
      </form>

      {/* ── Tabs ─────────────────────────────────────────── */}
      <div className="flex gap-2">
        <button
          onClick={() => setTab('invites')}
          className={tab === 'invites' ? 'chip-active' : 'chip-inactive'}
        >
          Invitations sent {pendingCount > 0 && `(${pendingCount} pending)`}
        </button>
        <button
          onClick={() => setTab('members')}
          className={tab === 'members' ? 'chip-active' : 'chip-inactive'}
        >
          My network ({members.length})
        </button>
      </div>

      {tab === 'invites' && (
        invites.length === 0 ? (
          <EmptyState
            icon={Send}
            title="No invitations yet"
            description="Invite someone by phone number to start building your network."
          />
        ) : (
          <div className="space-y-2">
            {invites.map((inv) => {
              const status = STATUS_STYLES[inv.status] || STATUS_STYLES.pending;
              const StatusIcon = status.icon;
              return (
                <div key={inv.id} className="card flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-sm text-gray-900 truncate">{inv.name || inv.phone}</p>
                      <RoleBadge role={inv.role} />
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${status.className}`}>
                        <StatusIcon size={12} />
                        {status.label}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {inv.name && `${inv.phone} • `}{inv.department} • {formatRelativeTime(inv.createdAt)}
                    </p>
                  </div>
                  {inv.status === INVITE_STATUS.PENDING && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleResend(inv)}
                        disabled={resendingId === inv.id}
                        className="btn-secondary text-xs px-3 py-1.5 flex items-center gap-1"
                      >
                        <RotateCw size={14} className={resendingId === inv.id ? 'animate-spin' : ''} />
                        Resend
                      </button>
                      <button
                        onClick={() => handleCancel(inv)}
                        className="text-xs px-3 py-1.5 text-rose-600 border border-rose-200 rounded-lg hover:bg-rose-50"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {tab === 'members' && (
        members.length === 0 ? (
          <EmptyState icon={Users} title="No members yet" />
        ) : (
          <div className="space-y-2">
            {members.map((m) => (
              <div key={m.id} className="card flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center font-semibold flex-shrink-0">
                  {m.name?.charAt(0)?.toUpperCase() || '?'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm text-gray-900 truncate">
                    {m.name} {m.id === userData.id && <span className="text-gray-400 font-normal">(you)</span>}
                  </p>
                  <p className="text-xs text-gray-500 truncate">{m.department}</p>
                </div>
                <RoleBadge role={m.role} />
              </div>
            ))}
          </div>
        )
      )}

      <div className="flex items-start gap-2 text-xs text-gray-500">
        <ShieldCheck size={16} className="text-indigo-500 flex-shrink-0" />
        <p>
          Invitation links only work for the phone number they were sent to. Anyone you add can use
          the features of the role you gave them, and can add members below their own role.
        </p>
      </div>

      {shareState && (
        <InviteShareModal
          invite={shareState.invite}
          smsResult={shareState.smsResult}
          onClose={() => setShareState(null)}
        />
      )}
    </div>
  );
}
