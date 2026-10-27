// ─────────────────────────────────────────────────────────
// Role Badge Component
// Shows a colored badge based on user role
// ─────────────────────────────────────────────────────────
import { ROLE_LABELS } from '../../utils/constants';

const roleStyles = {
  student: 'bg-blue-100 text-blue-800',
  faculty: 'bg-purple-100 text-purple-800',
  hod: 'bg-amber-100 text-amber-800',
  principal: 'bg-red-100 text-red-800',
};

export default function RoleBadge({ role }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
        roleStyles[role] || 'bg-gray-100 text-gray-800'
      }`}
    >
      {ROLE_LABELS[role] || role}
    </span>
  );
}
