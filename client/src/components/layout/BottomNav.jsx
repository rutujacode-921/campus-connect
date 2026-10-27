// ─────────────────────────────────────────────────────────
// Bottom Navigation Bar (Mobile-first)
// Shows 5 tabs: Home, Announcements, Events, Discussion, Placements
// ─────────────────────────────────────────────────────────
import { NavLink } from 'react-router-dom';
import { Home, Megaphone, CalendarDays, MessageSquare, Briefcase } from 'lucide-react';

const navItems = [
  { to: '/', icon: Home, label: 'Home' },
  { to: '/announcements', icon: Megaphone, label: 'Announce' },
  { to: '/events', icon: CalendarDays, label: 'Events' },
  { to: '/discussion', icon: MessageSquare, label: 'Discuss' },
  { to: '/placements', icon: Briefcase, label: 'Placements' },
];

export default function BottomNav() {
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 safe-bottom z-50">
      <div className="max-w-lg mx-auto flex justify-around items-center h-16">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-lg transition-colors ${
                isActive
                  ? 'text-indigo-600'
                  : 'text-gray-400 hover:text-gray-600'
              }`
            }
          >
            <Icon size={22} strokeWidth={isActive => isActive ? 2.5 : 1.5} />
            <span className="text-[10px] font-medium">{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
