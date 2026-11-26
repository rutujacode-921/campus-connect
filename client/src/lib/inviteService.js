// ─────────────────────────────────────────────────────────
// Invitation service ("Add Members")
//
// Flow:
//   1. A principal / HOD / faculty creates an invite for a phone number and
//      a role they are allowed to grant (see INVITABLE_ROLES).
//   2. The invite gets an unguessable ID; the link is <app>/join/<inviteId>.
//   3. The backend texts the link to the phone (Twilio). If SMS isn't
//      configured, the inviter can send it from their own SMS app instead.
//   4. Opening the link lets the invitee sign up / sign in and join the
//      inviter's network with the invited role (see JoinPage).
// ─────────────────────────────────────────────────────────
import {
  appCollection as collection,
  appDoc as doc,
  appGetDocs as getDocs,
  appQuery as query,
  appSetDoc as setDoc,
  appUpdateDoc as updateDoc,
  appWhere as where,
  appServerTimestamp as serverTimestamp,
  isMockMode,
} from './dataService';
import { db } from './firebase';
import { INVITE_STATUS, ROLE_LABELS, SERVER_URL } from '../utils/constants';
import { getInvitableRoles } from '../utils/permissions';
import { generateSecureToken } from '../utils/helpers';

export function buildInviteLink(inviteId) {
  return `${window.location.origin}/join/${inviteId}`;
}

// Keep in sync with the template in server/index.js
export function buildInviteMessage(invite) {
  return `${invite.inviterName} added you to their Campus Connect community as ${ROLE_LABELS[invite.role]}. Click here to join: ${buildInviteLink(invite.id)}`;
}

// "sms:" link that opens the inviter's own messaging app with the text filled in
export function buildSmsHref(invite) {
  return `sms:${invite.phone}?body=${encodeURIComponent(buildInviteMessage(invite))}`;
}

/**
 * Create (or reuse) a pending invitation.
 * `inviter` is the signed-in user's profile; `phone` must be normalised.
 * Returns { invite, reused }.
 */
export async function createInvite(inviter, { phone, role, department, name }) {
  if (!getInvitableRoles(inviter.role).includes(role)) {
    throw new Error(`A ${ROLE_LABELS[inviter.role]} cannot add a ${ROLE_LABELS[role]}.`);
  }
  if (phone === inviter.phone) {
    throw new Error('You cannot invite yourself.');
  }

  // Already a member of this network?
  const memberSnap = await getDocs(query(
    collection(db, 'users'),
    where('networkId', '==', inviter.networkId),
    where('phone', '==', phone)
  ));
  if (!memberSnap.empty) {
    const member = memberSnap.docs[0].data();
    throw new Error(`${member.name} is already in your network.`);
  }

  // Reuse a pending invite this inviter already sent to the same number,
  // updating the role/department if they changed their mind.
  const pendingSnap = await getDocs(query(
    collection(db, 'invites'),
    where('invitedBy', '==', inviter.id),
    where('phone', '==', phone),
    where('status', '==', INVITE_STATUS.PENDING)
  ));
  if (!pendingSnap.empty) {
    const existing = { id: pendingSnap.docs[0].id, ...pendingSnap.docs[0].data() };
    const changes = { role, department, name: name || existing.name || '' };
    await updateDoc(doc(db, 'invites', existing.id), changes);
    return { invite: { ...existing, ...changes }, reused: true };
  }

  const id = generateSecureToken();
  const invite = {
    phone,
    name: name || '',
    role,
    department,
    college: inviter.college || '',
    networkId: inviter.networkId,
    invitedBy: inviter.id,
    inviterName: inviter.name,
    inviterRole: inviter.role,
    status: INVITE_STATUS.PENDING,
    createdAt: serverTimestamp(),
  };
  await setDoc(doc(db, 'invites', id), invite);
  return { invite: { id, ...invite }, reused: false };
}

export async function cancelInvite(inviteId) {
  await updateDoc(doc(db, 'invites', inviteId), { status: INVITE_STATUS.CANCELLED });
}

/**
 * Ask the backend to text the invite link.
 * Resolves to { sent: true } or { sent: false, reason } — never throws, so
 * the UI can always fall back to "send it yourself".
 */
export async function sendInviteSms(inviteId) {
  if (isMockMode) {
    // The backend reads invites from Firestore, which demo mode doesn't use
    return { sent: false, reason: 'Demo mode: SMS is not sent automatically.' };
  }
  try {
    const res = await fetch(`${SERVER_URL}/api/send-invite`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inviteId }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.sent) return { sent: true };
    return { sent: false, reason: data.error || 'SMS could not be sent.' };
  } catch {
    return { sent: false, reason: 'SMS server is unreachable.' };
  }
}
