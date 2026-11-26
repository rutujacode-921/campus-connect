// ─────────────────────────────────────────────────────────
// Auth Context
// Provides authentication state and user data to the app
// Supports both Real Firebase and Zero-Config Offline Demo mode.
//
// Private networks:
//   Every user belongs to exactly one network (userData.networkId).
//   • Registering on your own starts a new, empty network (networkId = your uid).
//   • Accepting an "Add Members" invitation moves you into the inviter's
//     network with the role the inviter picked.
//   All app content is tagged with networkId and only visible inside it.
// ─────────────────────────────────────────────────────────
import { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  appLogin,
  appSignup,
  appLogout,
  appDeleteCurrentUser,
  appOnAuthStateChanged,
  appGetDoc,
  appUpdateDoc,
  appDoc,
  appRunTransaction,
  appServerTimestamp,
  isMockMode,
} from '../lib/dataService';
import { db } from '../lib/firebase';
import { ROLES, INVITE_STATUS } from '../utils/constants';

const AuthContext = createContext(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

function appError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

// Throws unless the invitation can still be accepted by this phone number
function assertInviteUsable(inviteSnap, phone) {
  if (!inviteSnap.exists()) {
    throw appError('app/invite-not-found', 'This invitation does not exist.');
  }
  const invite = inviteSnap.data();
  if (invite.status !== INVITE_STATUS.PENDING) {
    throw appError('app/invite-used', 'This invitation is no longer valid.');
  }
  if (invite.phone !== phone) {
    throw appError('app/invite-phone-mismatch', 'This invitation was sent to a different phone number.');
  }
  return invite;
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  // While signup is writing the profile, the auth listener must not read the
  // half-created user document and overwrite state with a fallback profile.
  const signingUpRef = useRef(false);

  // Reads a profile and makes sure it has a networkId. Accounts created
  // before networks existed are moved into a private network of their own.
  async function loadProfile(uid, fallback) {
    const userDoc = await appGetDoc(appDoc(db, 'users', uid));
    if (!userDoc.exists()) {
      return {
        id: uid,
        name: fallback?.displayName || 'Scholar',
        email: fallback?.email,
        role: ROLES.STUDENT,
        department: 'Computer Science',
        networkId: uid,
      };
    }
    const data = { id: uid, ...userDoc.data() };
    if (!data.networkId) {
      data.networkId = uid;
      appUpdateDoc(appDoc(db, 'users', uid), { networkId: uid }).catch((err) =>
        console.warn('Could not migrate legacy profile to a private network:', err)
      );
    }
    return data;
  }

  // ── Listen for auth state changes ──────────────────────
  useEffect(() => {
    const unsubscribe = appOnAuthStateChanged(async (user) => {
      setCurrentUser(user);

      if (user) {
        if (!signingUpRef.current) {
          try {
            setUserData(await loadProfile(user.uid, user));
          } catch (err) {
            console.error('Error fetching user profile:', err);
          }
        }
      } else {
        setUserData(null);
      }

      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // ── Sign Up ────────────────────────────────────────────
  // phone must already be normalised. When `invite` is given the account
  // joins the inviter's network with the invited role and department;
  // otherwise it starts a fresh private network.
  async function signup({ email, password, name, department, phone, role, college, invite }) {
    signingUpRef.current = true;
    try {
      const res = await appSignup(email, password, name, department);
      const uid = res.user.uid;

      const profile = {
        name,
        email: email.trim().toLowerCase(),
        phone,
        role: invite ? invite.role : role,
        department: invite ? invite.department : department,
        // Invited members belong to the inviter's college
        college: invite ? (invite.college || '') : (college || ''),
        networkId: invite ? invite.networkId : uid,
        createdAt: appServerTimestamp(),
      };
      if (invite) {
        profile.inviteId = invite.id;
        profile.invitedBy = invite.invitedBy;
        profile.joinedAt = appServerTimestamp();
      }

      try {
        await appRunTransaction(db, async (tx) => {
          const phoneRef = appDoc(db, 'phones', phone);
          const inviteRef = invite ? appDoc(db, 'invites', invite.id) : null;

          // Reads first (Firestore transactions require reads before writes)
          const phoneSnap = await tx.get(phoneRef);
          const inviteSnap = inviteRef ? await tx.get(inviteRef) : null;

          if (phoneSnap.exists() && phoneSnap.data().uid !== uid) {
            throw appError('app/phone-in-use', 'This phone number is already registered.');
          }
          if (inviteRef) assertInviteUsable(inviteSnap, phone);

          tx.set(phoneRef, { uid });
          tx.set(appDoc(db, 'users', uid), profile, { merge: true });
          if (inviteRef) {
            tx.update(inviteRef, {
              status: INVITE_STATUS.ACCEPTED,
              acceptedBy: uid,
              acceptedAt: appServerTimestamp(),
            });
          }
        });
      } catch (err) {
        // Don't leave behind an auth account with no profile
        await appDeleteCurrentUser().catch(() => {});
        throw err;
      }

      setUserData({ id: uid, ...profile });
      return res.user;
    } finally {
      signingUpRef.current = false;
    }
  }

  // ── Accept an invitation while already signed in ───────
  async function acceptInvite(inviteId) {
    if (!userData) throw appError('app/not-signed-in', 'Please sign in first.');
    const inviteRef = appDoc(db, 'invites', inviteId);
    const userRef = appDoc(db, 'users', userData.id);

    await appRunTransaction(db, async (tx) => {
      const inviteSnap = await tx.get(inviteRef);
      const invite = assertInviteUsable(inviteSnap, userData.phone);

      tx.update(userRef, {
        role: invite.role,
        department: invite.department,
        college: invite.college || '',
        networkId: invite.networkId,
        inviteId,
        invitedBy: invite.invitedBy,
        joinedAt: appServerTimestamp(),
      });
      tx.update(inviteRef, {
        status: INVITE_STATUS.ACCEPTED,
        acceptedBy: userData.id,
        acceptedAt: appServerTimestamp(),
      });
    });

    await refreshUserData();
  }

  // ── Login ──────────────────────────────────────────────
  async function login(email, password) {
    const res = await appLogin(email, password);
    const user = res.user;
    setUserData(await loadProfile(user.uid, user));
    return user;
  }

  // ── Logout ─────────────────────────────────────────────
  async function logout() {
    await appLogout();
    setCurrentUser(null);
    setUserData(null);
  }

  // ── Refresh user data ──────────────────────────────────
  async function refreshUserData() {
    const uid = currentUser?.uid || userData?.id;
    if (uid) {
      setUserData(await loadProfile(uid, currentUser));
    }
  }

  const value = {
    currentUser,
    userData,
    loading,
    signup,
    login,
    logout,
    acceptInvite,
    refreshUserData,
    isMockMode,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
