// ─────────────────────────────────────────────────────────
// Permission helpers
// Check what each role can do
// ─────────────────────────────────────────────────────────
import { ROLES, ALL_DEPARTMENTS } from './constants';

/**
 * Check if user can post announcements
 * Faculty, HOD, Principal can post. Students cannot.
 */
export function canPostAnnouncement(role) {
  return [ROLES.FACULTY, ROLES.HOD, ROLES.PRINCIPAL].includes(role);
}

/**
 * Get allowed announcement targets for a role
 * - Principal: All Departments + any department
 * - HOD: own department only
 * - Faculty: own department only
 */
export function getAnnouncementTargets(role, userDepartment) {
  if (role === ROLES.PRINCIPAL) {
    return [ALL_DEPARTMENTS]; // Principal selects from all
  }
  return [userDepartment]; // HOD/Faculty: own department only
}

/**
 * Check if user can target "All Departments"
 */
export function canTargetAllDepartments(role) {
  return role === ROLES.PRINCIPAL;
}

/**
 * Check if user can create/edit events
 */
export function canCreateEvent(role) {
  return [ROLES.FACULTY, ROLES.HOD, ROLES.PRINCIPAL].includes(role);
}

/**
 * Check if user can start/stop events
 * Only HOD and Principal
 */
export function canControlEventStatus(role) {
  return [ROLES.HOD, ROLES.PRINCIPAL].includes(role);
}

/**
 * Check if user can post in Placement Hub
 */
export function canPostPlacement(role) {
  return [ROLES.FACULTY, ROLES.HOD, ROLES.PRINCIPAL].includes(role);
}

/**
 * Check if user can scan tickets (gate check-in)
 */
export function canScanTickets(role) {
  return [ROLES.FACULTY, ROLES.HOD, ROLES.PRINCIPAL].includes(role);
}

/**
 * Check if user can view sales dashboard
 */
export function canViewDashboard(role) {
  return [ROLES.HOD, ROLES.PRINCIPAL].includes(role);
}

/**
 * Check if user can moderate (delete others' posts, view reports)
 */
export function canModerate(role) {
  return [ROLES.FACULTY, ROLES.HOD, ROLES.PRINCIPAL].includes(role);
}

/**
 * Check if user can assign roles (admin function)
 */
export function canAssignRoles(role) {
  return role === ROLES.PRINCIPAL;
}

