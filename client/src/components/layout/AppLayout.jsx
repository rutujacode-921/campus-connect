// ─────────────────────────────────────────────────────────
// App Layout
// Wraps all authenticated pages with Header + BottomNav
// ─────────────────────────────────────────────────────────
import { Outlet } from 'react-router-dom';
import Header from './Header';
import BottomNav from './BottomNav';

export default function AppLayout() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="pb-20">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
