// ─────────────────────────────────────────────────────────
// Home Page
// Dynamic dashboard showing latest important announcement,
// upcoming events, placement highlights, quick links, and demo seeder.
// ─────────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  appCollection as collection,
  appQuery as query,
  appWhere as where,
  appOrderBy as orderBy,
  appLimit as limit,
  appGetDocs as getDocs,
} from '../lib/dataService';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import {
  Megaphone, CalendarDays, Briefcase, MessageSquare, Ticket,
  QrCode, BarChart3, Pin, ArrowRight, Sparkles, Building2,
  Clock, MapPin, CheckCircle2, ChevronRight, ShieldCheck
} from 'lucide-react';
import { formatDateTime, formatCurrency, formatRelativeTime } from '../utils/helpers';
import { canScanTickets, canViewDashboard } from '../utils/permissions';
import { seedDemoData } from '../utils/seedData';
import RoleBadge from '../components/common/RoleBadge';
import LoadingSpinner from '../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

export default function HomePage() {
  const { userData } = useAuth();
  const navigate = useNavigate();

  const [importantAnnouncement, setImportantAnnouncement] = useState(null);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [latestDrive, setLatestDrive] = useState(null);
  const [myTicketsCount, setMyTicketsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    if (!userData) return;

    let isMounted = true;

    async function fetchHomeData() {
      try {
        // 1. Fetch latest important announcement
        const annQ = query(
          collection(db, 'announcements'),
          where('networkId', '==', userData.networkId),
          where('important', '==', true),
          orderBy('createdAt', 'desc'),
          limit(1)
        );
        const annSnap = await getDocs(annQ);
        if (!annSnap.empty && isMounted) {
          setImportantAnnouncement({ id: annSnap.docs[0].id, ...annSnap.docs[0].data() });
        }

        // 2. Fetch next 3 upcoming/ongoing events
        const evtQ = query(
          collection(db, 'events'),
          where('networkId', '==', userData.networkId),
          where('status', 'in', ['upcoming', 'ongoing']),
          orderBy('date', 'asc'),
          limit(3)
        );
        const evtSnap = await getDocs(evtQ);
        if (isMounted) {
          setUpcomingEvents(evtSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        }

        // 3. Fetch latest placement drive
        const placeQ = query(
          collection(db, 'placementPosts'),
          where('networkId', '==', userData.networkId),
          where('type', '==', 'drive'),
          orderBy('createdAt', 'desc'),
          limit(1)
        );
        const placeSnap = await getDocs(placeQ);
        if (!placeSnap.empty && isMounted) {
          setLatestDrive({ id: placeSnap.docs[0].id, ...placeSnap.docs[0].data() });
        }

        // 4. If student, fetch my active tickets count
        if (userData.role === 'student') {
          const tixQ = query(
            collection(db, 'tickets'),
            where('userId', '==', userData.id),
            where('status', '==', 'valid')
          );
          const tixSnap = await getDocs(tixQ);
          if (isMounted) {
            setMyTicketsCount(tixSnap.size);
          }
        }
      } catch (err) {
        console.warn('Home data fetch notice:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchHomeData();
    return () => { isMounted = false; };
  }, [userData]);

  // One-click demo data seeder
  async function handleSeed() {
    setSeeding(true);
    try {
      await seedDemoData(userData.networkId);
      toast.success('Demo data refreshed successfully!');
      setTimeout(() => window.location.reload(), 1000);
    } catch (err) {
      console.error('Seed error:', err);
      toast.error('Could not seed data: ' + err.message);
    } finally {
      setSeeding(false);
    }
  }

  if (loading) return <LoadingSpinner size="lg" className="py-24" />;

  return (
    <div className="page-container animate-fade-in space-y-5">
      {/* ── Welcome Banner ─────────────────────────────────── */}
      <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-indigo-950 text-white rounded-2xl p-5 shadow-sm relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 opacity-10 pointer-events-none flex items-center pr-6">
          <Building2 size={160} />
        </div>
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs tracking-wider uppercase font-semibold text-indigo-300">
              Campus Connect Portal
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            <span className="text-xs text-indigo-200">
              {userData?.college ? `${userData.college} • ` : ''}{userData?.department}
            </span>
          </div>
          <h1 className="text-xl md:text-2xl font-bold mb-1">
            Welcome back, {userData?.name || 'Scholar'}!
          </h1>
          <p className="text-xs md:text-sm text-indigo-200 mb-4 max-w-md">
            Stay updated with college notices, book event passes, network in discussions, and track placement opportunities.
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <RoleBadge role={userData?.role} />
            <span className="text-xs bg-white/10 backdrop-blur-sm px-2.5 py-1 rounded-full text-white/90">
              Role: <strong className="capitalize">{userData?.role}</strong>
            </span>

            {/* Quick seeder button if empty or for demo */}
            <button
              onClick={handleSeed}
              disabled={seeding}
              className="ml-auto inline-flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs font-semibold px-3 py-1.5 rounded-lg shadow transition-all active:scale-95 disabled:opacity-50"
              title="Refreshes or populates sample data"
            >
              <Sparkles size={14} className={seeding ? 'animate-spin' : ''} />
              {seeding ? 'Refreshing...' : 'Seed / Reset Demo Data'}
            </button>
          </div>
        </div>
      </div>

      {/* ── Quick Action Grid ─────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {userData?.role === 'student' ? (
          <Link
            to="/my-tickets"
            className="card hover:shadow-md transition border-slate-200/80 p-3.5 flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Ticket size={20} />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">My Passes</p>
                <p className="text-sm font-bold text-slate-800">{myTicketsCount} Active</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-slate-400 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        ) : (
          <Link
            to="/gate-checkin"
            className="card hover:shadow-md transition border-slate-200/80 p-3.5 flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                <QrCode size={20} />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">Gate Pass</p>
                <p className="text-sm font-bold text-slate-800">Scan QR</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-slate-400 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        )}

        {canViewDashboard(userData?.role) ? (
          <Link
            to="/admin/sales"
            className="card hover:shadow-md transition border-slate-200/80 p-3.5 flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                <BarChart3 size={20} />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">Analytics</p>
                <p className="text-sm font-bold text-slate-800">Sales Hub</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-slate-400 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        ) : (
          <Link
            to="/announcements"
            className="card hover:shadow-md transition border-slate-200/80 p-3.5 flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Megaphone size={20} />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">Official</p>
                <p className="text-sm font-bold text-slate-800">Notices</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-slate-400 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        )}

        <Link
          to="/discussion"
          className="card hover:shadow-md transition border-slate-200/80 p-3.5 flex items-center justify-between group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-105 transition-transform">
              <MessageSquare size={20} />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">Community</p>
              <p className="text-sm font-bold text-slate-800">Forum</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-slate-400 group-hover:translate-x-0.5 transition-transform" />
        </Link>

        <Link
          to="/placements"
          className="card hover:shadow-md transition border-slate-200/80 p-3.5 flex items-center justify-between group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Briefcase size={20} />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">Careers</p>
              <p className="text-sm font-bold text-slate-800">Placement</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-slate-400 group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>

      {/* ── Latest Important Announcement ──────────────────── */}
      {importantAnnouncement ? (
        <div className="card border-l-4 border-l-rose-500 bg-gradient-to-r from-rose-50/70 via-white to-white shadow-sm p-4">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <span className="badge-important flex items-center gap-1 font-semibold">
                <Pin size={12} className="text-rose-600" /> Important Notice
              </span>
              <span className="text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                Target: {importantAnnouncement.target}
              </span>
            </div>
            <Link
              to="/announcements"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5"
            >
              View All <ArrowRight size={12} />
            </Link>
          </div>
          <h3 className="font-semibold text-slate-900 text-base mb-1">
            {importantAnnouncement.title}
          </h3>
          <p className="text-sm text-slate-600 line-clamp-2 mb-3">
            {importantAnnouncement.message}
          </p>
          <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
            <span>Posted by: <strong className="text-slate-700">{importantAnnouncement.postedByName}</strong> ({importantAnnouncement.postedByRole})</span>
            <span>{formatRelativeTime(importantAnnouncement.createdAt)}</span>
          </div>
        </div>
      ) : null}

      {/* ── Upcoming Events Section ───────────────────────── */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <CalendarDays size={18} className="text-indigo-600" />
            <h2 className="font-bold text-slate-900 text-base md:text-lg">Upcoming Campus Events</h2>
          </div>
          <Link
            to="/events"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
          >
            Full Schedule <ArrowRight size={14} />
          </Link>
        </div>

        {upcomingEvents.length === 0 ? (
          <div className="card text-center py-8 text-slate-400">
            <CalendarDays size={32} className="mx-auto mb-2 opacity-50" />
            <p className="text-sm">No upcoming events scheduled right now.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {upcomingEvents.map((evt) => {
              const seatsLeft = evt.capacity - (evt.ticketsSold || 0);
              return (
                <div
                  key={evt.id}
                  onClick={() => navigate(`/events/${evt.id}`)}
                  className="card hover:shadow-md transition-all cursor-pointer border-slate-200 flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className={`badge text-[11px] ${
                        evt.status === 'ongoing' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                      }`}>
                        {evt.status === 'ongoing' ? '● Live Now' : 'Upcoming'}
                      </span>
                      <span className="font-bold text-sm text-indigo-600">
                        {formatCurrency(evt.price)}
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-1">
                      {evt.title}
                    </h3>
                    <p className="text-xs text-slate-500 line-clamp-2 mt-1 mb-3">
                      {evt.description || 'Join your fellow students and faculty for this campus event.'}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px] text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <Clock size={12} className="text-slate-400" />
                      <span>{formatDateTime(evt.date)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <MapPin size={12} className="text-slate-400" />
                        <span className="truncate max-w-[120px]">{evt.venue}</span>
                      </span>
                      <span className="font-medium text-slate-600">
                        {seatsLeft > 0 ? `${seatsLeft} seats left` : 'Sold Out'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Latest Placement Drive Highlight ──────────────── */}
      {latestDrive && (
        <div className="card bg-gradient-to-r from-teal-50/50 via-white to-white border-slate-200">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="badge bg-teal-100 text-teal-800 font-semibold text-xs">
                Featured Placement Drive
              </span>
              <span className="text-xs font-semibold text-slate-800">{latestDrive.company}</span>
            </div>
            <Link
              to="/placements"
              className="text-xs font-medium text-teal-700 hover:text-teal-900 flex items-center gap-0.5"
            >
              Placement Hub <ArrowRight size={12} />
            </Link>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h4 className="font-bold text-slate-900 text-sm md:text-base">
                {latestDrive.role} — {latestDrive.company}
              </h4>
              <p className="text-xs text-slate-600 mt-0.5">
                Eligibility: <strong className="text-slate-700">{latestDrive.eligibility || 'All eligible final year students'}</strong>
              </p>
              {latestDrive.driveDate && (
                <p className="text-xs text-slate-500 mt-0.5">
                  Drive Date: {latestDrive.driveDate}
                </p>
              )}
            </div>

            <Link
              to="/placements"
              className="btn-primary text-xs self-start md:self-center bg-teal-600 hover:bg-teal-700 flex items-center gap-1.5"
            >
              <CheckCircle2 size={14} />
              View & Mark Interested
            </Link>
          </div>
        </div>
      )}

      {/* ── Security & Role Guidelines Banner ─────────────── */}
      <div className="p-4 bg-slate-100/80 rounded-xl border border-slate-200/80 text-xs text-slate-600 flex items-start gap-3">
        <ShieldCheck size={20} className="text-indigo-600 flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-slate-800">
            Role-Based Access Control Active
          </p>
          <p>
            Logged in as <strong className="text-slate-900 capitalize">{userData?.name}</strong> ({userData?.role}).
            {userData?.role === 'principal' && ' You have institutional administrative rights to all departments, events, and announcements.'}
            {userData?.role === 'hod' && ` You can manage notices for ${userData?.department} and start/stop live campus events.`}
            {userData?.role === 'faculty' && ` You can publish notices for ${userData?.department}, edit events, and verify tickets at the gate.`}
            {userData?.role === 'student' && ' You can browse notices, book QR passes, participate in discussions, and register for campus placements.'}
          </p>
        </div>
      </div>
    </div>
  );
}
