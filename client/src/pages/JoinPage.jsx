// ─────────────────────────────────────────────────────────
// Join Page — opened from the invitation SMS link (/join/:inviteId)
//
//  • Not signed in  → create an account (role & network come from the invite)
//                     or sign in to an existing one and come back here.
//  • Signed in      → accept the invitation and switch into the inviter's
//                     network with the invited role.
// The invitation only works for the phone number it was sent to.
// ─────────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { GraduationCap, UserPlus, CheckCircle2, AlertTriangle, Eye, EyeOff, LogOut } from 'lucide-react';
import {
  appDoc as doc,
  appGetDoc as getDoc,
  appUpdateDoc as updateDoc,
} from '../lib/dataService';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { INVITE_STATUS, ROLE_LABELS } from '../utils/constants';
import { isValidEmail, maskPhone } from '../utils/helpers';
import RoleBadge from '../components/common/RoleBadge';
import LoadingSpinner from '../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

function Shell({ children }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-indigo-200">
            <GraduationCap size={32} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Campus Connect</h1>
        </div>
        {children}
      </div>
    </div>
  );
}

function Notice({ title, children }) {
  return (
    <Shell>
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 text-center">
        <AlertTriangle size={32} className="text-amber-500 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-gray-900 mb-2">{title}</h2>
        <div className="text-sm text-gray-500 space-y-4">{children}</div>
      </div>
    </Shell>
  );
}

export default function JoinPage() {
  const { inviteId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser, userData, loading: authLoading, signup, acceptInvite, logout } = useAuth();

  const [invite, setInvite] = useState(null);
  const [loadingInvite, setLoadingInvite] = useState(true);
  const [working, setWorking] = useState(false);

  // signup form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'invites', inviteId));
        if (!active) return;
        if (snap.exists()) {
          const data = { id: inviteId, ...snap.data() };
          setInvite(data);
          setName(data.name || '');
        }
      } catch (err) {
        console.error('Load invite error:', err);
      } finally {
        if (active) setLoadingInvite(false);
      }
    })();
    return () => { active = false; };
  }, [inviteId]);

  function describeError(err) {
    if (err.code === 'auth/email-already-in-use') return 'This email is already registered. Sign in instead.';
    if (err.code === 'app/phone-in-use') return 'This phone number already has an account. Sign in instead.';
    if (err.code === 'auth/weak-password') return 'Password is too weak';
    return err.message || 'Something went wrong. Please try again.';
  }

  async function handleSignup(e) {
    e.preventDefault();
    if (!name.trim()) return toast.error('Please enter your name');
    if (!isValidEmail(email)) return toast.error('Please enter a valid email');
    if (password.length < 6) return toast.error('Password must be at least 6 characters');
    if (password !== confirmPassword) return toast.error('Passwords do not match');

    setWorking(true);
    try {
      await signup({
        email,
        password,
        name: name.trim(),
        department: invite.department,
        phone: invite.phone,
        role: invite.role,
        invite,
      });
      toast.success(`Welcome to ${invite.inviterName}'s network!`);
      navigate('/', { replace: true });
    } catch (err) {
      console.error('Join signup error:', err);
      toast.error(describeError(err));
    } finally {
      setWorking(false);
    }
  }

  async function handleAccept() {
    setWorking(true);
    try {
      await acceptInvite(invite.id);
      toast.success(`You joined ${invite.inviterName}'s network as ${ROLE_LABELS[invite.role]}`);
      navigate('/', { replace: true });
    } catch (err) {
      console.error('Accept invite error:', err);
      toast.error(describeError(err));
    } finally {
      setWorking(false);
    }
  }

  async function handleDecline() {
    setWorking(true);
    try {
      await updateDoc(doc(db, 'invites', invite.id), { status: INVITE_STATUS.DECLINED });
      toast.success('Invitation declined');
      navigate('/', { replace: true });
    } catch (err) {
      console.error('Decline invite error:', err);
      toast.error('Could not decline invitation');
    } finally {
      setWorking(false);
    }
  }

  if (loadingInvite || authLoading || (currentUser && !userData)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!invite) {
    return (
      <Notice title="Invitation not found">
        <p>This link is invalid. Ask the person who invited you to send it again.</p>
        <Link to="/" className="btn-primary inline-flex">Go to Campus Connect</Link>
      </Notice>
    );
  }

  if (invite.status !== INVITE_STATUS.PENDING) {
    const alreadyJoined = invite.status === INVITE_STATUS.ACCEPTED && userData?.id === invite.acceptedBy;
    return (
      <Notice title={alreadyJoined ? "You've already joined" : 'Invitation no longer valid'}>
        <p>
          {alreadyJoined
            ? `You're a member of ${invite.inviterName}'s network.`
            : `This invitation was ${invite.status}. Ask ${invite.inviterName} to send a new one.`}
        </p>
        <Link to="/" className="btn-primary inline-flex">Go to Campus Connect</Link>
      </Notice>
    );
  }

  const inviteCard = (
    <div className="flex items-start gap-3 p-4 bg-indigo-50 border border-indigo-100 rounded-xl mb-5">
      <div className="p-2 bg-white rounded-lg">
        <UserPlus size={20} className="text-indigo-600" />
      </div>
      <div className="text-sm text-gray-700">
        <p>
          <strong>{invite.inviterName}</strong> ({ROLE_LABELS[invite.inviterRole]}) added you to their community.
        </p>
        <div className="flex items-center gap-2 mt-2 flex-wrap">
          <span className="text-xs text-gray-500">Your role:</span>
          <RoleBadge role={invite.role} />
          <span className="text-xs text-gray-500">• {invite.department}</span>
          {invite.college && <span className="text-xs text-gray-500">• {invite.college}</span>}
        </div>
      </div>
    </div>
  );

  // ── Signed in ────────────────────────────────────────
  if (currentUser && userData) {
    if (userData.phone !== invite.phone) {
      return (
        <Notice title="This invitation isn't for this account">
          <p>
            It was sent to {maskPhone(invite.phone)}, but you're signed in
            {userData.phone ? ` with ${maskPhone(userData.phone)}` : ' with an account that has no phone number'}.
            Sign out and use the account for that number.
          </p>
          <button
            onClick={() => logout()}
            className="btn-secondary inline-flex items-center gap-2"
          >
            <LogOut size={16} /> Sign out
          </button>
        </Notice>
      );
    }

    const switchingNetwork = userData.networkId !== invite.networkId;
    return (
      <Shell>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          {inviteCard}
          <p className="text-sm text-gray-600 mb-4">
            Signed in as <strong>{userData.name}</strong> ({ROLE_LABELS[userData.role]}).
          </p>
          {switchingNetwork && (
            <div className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg p-3 mb-4">
              <AlertTriangle size={16} className="flex-shrink-0" />
              <p>
                Joining moves you out of your current network. You'll only see content from{' '}
                {invite.inviterName}'s network, and your role becomes {ROLE_LABELS[invite.role]}.
              </p>
            </div>
          )}
          <div className="flex gap-2">
            <button
              onClick={handleAccept}
              disabled={working}
              className="btn-primary flex-1 flex items-center justify-center gap-2"
            >
              <CheckCircle2 size={18} />
              Join as {ROLE_LABELS[invite.role]}
            </button>
            <button onClick={handleDecline} disabled={working} className="btn-secondary">
              Decline
            </button>
          </div>
        </div>
      </Shell>
    );
  }

  // ── Not signed in: create account via invite ─────────
  return (
    <Shell>
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        {inviteCard}

        <form onSubmit={handleSignup} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
            <input value={invite.phone} className="input bg-gray-50 text-gray-500" disabled />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
              className="input"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="input pr-10"
                required
                minLength={6}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Confirm Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="input"
              required
            />
          </div>

          <button
            type="submit"
            disabled={working}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            {working ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <UserPlus size={18} />
                Create account & join
              </>
            )}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-4">
          Already have an account?{' '}
          <Link
            to="/login"
            state={{ from: location }}
            className="text-indigo-600 font-medium hover:text-indigo-700"
          >
            Sign in to join
          </Link>
        </p>
      </div>
    </Shell>
  );
}
