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

