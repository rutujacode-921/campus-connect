// ─────────────────────────────────────────────────────────
// Constants used across the app
// ─────────────────────────────────────────────────────────

// Available departments
export const DEPARTMENTS = [
  'Computer Science',
  'IT',
  'Mechanical',
  'Electronics',
  'Civil',
];

// Special target for announcements visible to everyone
export const ALL_DEPARTMENTS = 'All Departments';

// User roles (ordered by privilege level)
export const ROLES = {
  STUDENT: 'student',
  FACULTY: 'faculty',
  HOD: 'hod',
  PRINCIPAL: 'principal',
};

// Role display names
export const ROLE_LABELS = {
  student: 'Student',
  faculty: 'Faculty',
  hod: 'HOD',
  principal: 'Principal',
};

// Roles a user may pick when they register on their own.
// A self-registered user always starts a brand-new, empty private network,
// so the role only has meaning inside the network they build themselves.
export const SIGNUP_ROLES = [ROLES.STUDENT, ROLES.FACULTY, ROLES.HOD, ROLES.PRINCIPAL];

// "Add Members" hierarchy: which roles each role is allowed to invite.
// Students cannot add anyone. Keep in sync with canInvite() in firestore.rules.
export const INVITABLE_ROLES = {
  principal: [ROLES.HOD, ROLES.FACULTY, ROLES.STUDENT],
  hod: [ROLES.FACULTY, ROLES.STUDENT],
  faculty: [ROLES.STUDENT],
  student: [],
};

// Label shown in the "Add Members" role picker
export const INVITE_ROLE_LABELS = {
  hod: 'HOD',
  faculty: 'Faculty / Staff',
  student: 'Student',
};

// Invitation status values
export const INVITE_STATUS = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  CANCELLED: 'cancelled',
  DECLINED: 'declined',
};

// Country code assumed when a 10-digit phone number is typed without one
export const DEFAULT_COUNTRY_CODE = '+91';

// Event status values
export const EVENT_STATUS = {
  UPCOMING: 'upcoming',
  ONGOING: 'ongoing',
  ENDED: 'ended',
};

// Placement post types
export const PLACEMENT_TYPES = {
  DRIVE: 'drive',
  PREPARATION: 'preparation',
  TRAINING: 'training',
};

// Maximum tickets per user per event
export const MAX_TICKETS_PER_USER = 4;

// Backend server URL
export const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:5000';

// Razorpay key (public, safe for frontend)
export const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID || '';

