// ─────────────────────────────────────────────────────────
// Utility helper functions
// ─────────────────────────────────────────────────────────
import { format, formatDistanceToNow, isAfter, isBefore } from 'date-fns';
import { DEFAULT_COUNTRY_CODE } from './constants';

/**
 * Format a Firestore timestamp to a readable string
 */
export function formatDate(timestamp) {
  if (!timestamp) return '';
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return format(date, 'MMM d, yyyy');
}

/**
 * Format a Firestore timestamp to date + time
 */
export function formatDateTime(timestamp) {
  if (!timestamp) return '';
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return format(date, 'MMM d, yyyy • h:mm a');
}

/**
 * Format relative time (e.g., "5 minutes ago")
 */
export function formatRelativeTime(timestamp) {
  if (!timestamp) return '';
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return formatDistanceToNow(date, { addSuffix: true });
}

/**
 * Format currency in INR
 */
export function formatCurrency(amount) {
  if (amount === 0) return 'Free';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Generate a unique ID
 */
export function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

/**
 * Truncate text with ellipsis
 */
export function truncateText(text, maxLength = 100) {
  if (!text || text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
}

/**
 * Get initials from a name (for avatars)
 */
export function getInitials(name) {
  if (!name) return '?';
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .substring(0, 2);
}

/**
 * Validate email format
 */
export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Normalise a phone number to E.164-ish form ("+919876543210") so the same
 * number always matches, however it was typed. A bare 10-digit number gets
 * the default country code. Returns '' when the input is not a usable number.
 */
export function normalizePhone(raw) {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  const hasPlus = trimmed.startsWith('+');
  let digits = trimmed.replace(/\D/g, '');
  if (!hasPlus) {
    if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
    if (digits.length === 10) return DEFAULT_COUNTRY_CODE + digits;
  }
  if (digits.length < 8 || digits.length > 15) return '';
  return '+' + digits;
}

/**
 * Check whether a phone number can be normalised
 */
export function isValidPhone(raw) {
  return normalizePhone(raw) !== '';
}

/**
 * Mask a phone number for display: +91••••••3210
 */
export function maskPhone(phone) {
  if (!phone) return '';
  const tail = phone.slice(-4);
  const head = phone.startsWith('+') ? phone.slice(0, 3) : '';
  return head + '••••••' + tail;
}

/**
 * Cryptographically random token, used as an invitation ID so invite
 * links cannot be guessed.
 */
export function generateSecureToken(bytes = 18) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Check if a date is in the future
 */
export function isFutureDate(date) {
  return isAfter(new Date(date), new Date());
}

/**
 * Check if a date is in the past
 */
export function isPastDate(date) {
  return isBefore(new Date(date), new Date());
}

