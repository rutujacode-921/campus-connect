// ─────────────────────────────────────────────────────────
// Admin Sales & Attendance Dashboard
// Role restricted to: HOD, Principal.
// Overview metrics: Total Revenue, Total Tickets Sold, Checked In, Attendance Rate.
// Event-wise analytics table and CSV export of attendees.
// ─────────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
import {
  appCollection as collection,
  appGetDocs as getDocs,
  appQuery as query,
  appOrderBy as orderBy,
  appWhere as where,
} from '../lib/dataService';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency, formatDateTime } from '../utils/helpers';
import {
  BarChart3, IndianRupee, Users, CheckCircle2, Download,
  Filter, Calendar, Ticket, ArrowUpRight, Search
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Papa from 'papaparse';
import toast from 'react-hot-toast';

export default function AdminSalesDashboardPage() {
  const { userData } = useAuth();

  const [events, setEvents] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedEventId, setSelectedEventId] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!userData?.networkId) return;
    async function fetchDashboardData() {
      try {
        // Fetch all events
        const eventsSnap = await getDocs(query(collection(db, 'events'), where('networkId', '==', userData.networkId), orderBy('date', 'desc')));
        const eventsList = eventsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        setEvents(eventsList);

        // Fetch all tickets
        const ticketsSnap = await getDocs(query(collection(db, 'tickets'), where('networkId', '==', userData.networkId), orderBy('createdAt', 'desc')));
        const ticketsList = ticketsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        setTickets(ticketsList);

        // Fetch payments
        const paySnap = await getDocs(query(collection(db, 'payments'), where('networkId', '==', userData.networkId)));
        const paymentsList = paySnap.docs.map(d => ({ id: d.id, ...d.data() }));
        setPayments(paymentsList);
      } catch (err) {
        console.error('Failed to load sales data:', err);
        toast.error('Failed to load dashboard metrics');
      } finally {
        setLoading(false);
      }
    }

    fetchDashboardData();
  }, [userData?.networkId]);

  // Compute metrics
  const filteredTickets = tickets.filter(t => {
    const matchesEvent = selectedEventId === 'all' || t.eventId === selectedEventId;
    const matchesSearch = !searchQuery ||
      t.userName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.userEmail?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.ticketId?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.userDepartment?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesEvent && matchesSearch;
  });

  const totalTicketsSold = selectedEventId === 'all'
    ? tickets.length
    : tickets.filter(t => t.eventId === selectedEventId).length;

  const totalCheckedIn = selectedEventId === 'all'
    ? tickets.filter(t => t.status === 'used').length
    : tickets.filter(t => t.eventId === selectedEventId && t.status === 'used').length;

  const totalRevenue = selectedEventId === 'all'
    ? tickets.reduce((sum, t) => sum + Number(t.price || 0), 0)
    : tickets.filter(t => t.eventId === selectedEventId).reduce((sum, t) => sum + Number(t.price || 0), 0);

  const attendanceRate = totalTicketsSold > 0
    ? Math.round((totalCheckedIn / totalTicketsSold) * 100)
    : 0;

  // ── CSV Export Functionality ─────────────────────────────
  function exportAttendeesCSV() {
    if (filteredTickets.length === 0) {
      toast.error('No attendee records to export');
      return;
    }

    const csvData = filteredTickets.map(t => ({
      'Ticket ID': t.ticketId || t.id,
      'Attendee Name': t.userName || 'N/A',
      'Attendee Email': t.userEmail || 'N/A',
      'Department': t.userDepartment || 'N/A',
      'Event Name': t.eventTitle || 'N/A',
      'Ticket Price (INR)': t.price || 0,
      'Gate Status': t.status === 'used' ? 'CHECKED IN' : 'VALID / PENDING',
      'Order ID': t.orderId || 'N/A',
      'Payment ID': t.paymentId || 'N/A',
      'Purchase Date': t.createdAt?.toDate ? formatDateTime(t.createdAt.toDate()) : 'N/A',
      'Check-in Time': t.checkedInAt?.toDate ? formatDateTime(t.checkedInAt.toDate()) : 'N/A',
    }));

    const csvString = Papa.unparse(csvData);
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    const eventName = selectedEventId === 'all'
      ? 'all_campus_events'
      : (events.find(e => e.id === selectedEventId)?.title?.toLowerCase().replace(/\s+/g, '_') || 'event');

    link.setAttribute('href', url);
    link.setAttribute('download', `attendees_${eventName}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.success('Attendee CSV downloaded successfully!');
  }

  if (loading) return <LoadingSpinner size="lg" className="py-24" />;

  return (
    <div className="page-container animate-fade-in space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 size={24} className="text-indigo-600" />
            <h1 className="section-heading mb-0">Event Sales & Gate Analytics</h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time financial performance and verified gate attendance records.
          </p>
        </div>

        {/* CSV Export Button */}
        <button
          onClick={exportAttendeesCSV}
          className="btn-primary text-xs py-2 px-4 flex items-center gap-2 self-start sm:self-auto bg-emerald-600 hover:bg-emerald-700 shadow"
        >
          <Download size={16} /> Export Attendees CSV
        </button>
      </div>

      {/* ── Filter Bar ──────────────────────────────────────── */}
      <div className="card p-3 flex flex-col sm:flex-row items-center gap-3 border-slate-200">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter size={16} className="text-slate-400 flex-shrink-0" />
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="input py-1.5 text-xs font-semibold"
          >
            <option value="all">📊 All Events Aggregated</option>
            {events.map(ev => (
              <option key={ev.id} value={ev.id}>{ev.title}</option>
            ))}
          </select>
        </div>

        <div className="relative w-full sm:flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search attendee by name, email, department, or Ticket ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input pl-9 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* ── Top Metric Cards ─────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="card border-slate-200 p-4">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Total Revenue
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-black text-indigo-700">
              {formatCurrency(totalRevenue)}
            </span>
            <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
              <IndianRupee size={16} />
            </div>
          </div>
          <span className="text-[10px] text-slate-400 mt-1 block">From verified ticket sales</span>
        </div>

        <div className="card border-slate-200 p-4">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Tickets Sold
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-black text-slate-900">
              {totalTicketsSold}
            </span>
            <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
              <Ticket size={16} />
            </div>
          </div>
          <span className="text-[10px] text-slate-400 mt-1 block">Registered student passes</span>
        </div>

        <div className="card border-slate-200 p-4">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Checked In At Gate
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-black text-emerald-600">
              {totalCheckedIn}
            </span>
            <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 size={16} />
            </div>
          </div>
          <span className="text-[10px] text-slate-400 mt-1 block">Scanned by faculty gate staff</span>
        </div>

        <div className="card border-slate-200 p-4">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Turnout Rate
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-black text-purple-700">
              {attendanceRate}%
            </span>
            <div className="p-1.5 rounded-lg bg-purple-50 text-purple-600">
              <Users size={16} />
            </div>
          </div>
          <span className="text-[10px] text-slate-400 mt-1 block">Checked-in vs sold ratio</span>
        </div>
      </div>

      {/* ── Per-Event Breakdown Summary Table ────────────────── */}
      {selectedEventId === 'all' && (
        <div className="card border-slate-200 overflow-hidden p-0">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h3 className="font-bold text-slate-800 text-sm">Campus Events Breakdown</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-600 uppercase font-semibold">
                <tr>
                  <th className="px-4 py-2.5">Event Title</th>
                  <th className="px-4 py-2.5">Price</th>
                  <th className="px-4 py-2.5">Sold / Capacity</th>
                  <th className="px-4 py-2.5">Checked In</th>
                  <th className="px-4 py-2.5">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((ev) => {
                  const evTickets = tickets.filter(t => t.eventId === ev.id);
                  const checkedIn = evTickets.filter(t => t.status === 'used').length;
                  const rev = evTickets.reduce((s, t) => s + Number(t.price || 0), 0);
                  return (
                    <tr key={ev.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-900">{ev.title}</td>
                      <td className="px-4 py-3 text-slate-600">{formatCurrency(ev.price)}</td>
                      <td className="px-4 py-3 text-slate-700 font-medium">{evTickets.length} / {ev.capacity}</td>
                      <td className="px-4 py-3 text-emerald-600 font-semibold">{checkedIn}</td>
                      <td className="px-4 py-3 font-bold text-indigo-700">{formatCurrency(rev)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Attendee Roster Table ───────────────────────────── */}
      <div className="card border-slate-200 overflow-hidden p-0">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-bold text-slate-800 text-sm">
            Registered Attendees Roster ({filteredTickets.length})
          </h3>
          <span className="text-[11px] text-slate-500">
            Showing matching records
          </span>
        </div>

        {filteredTickets.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            No attendee records found matching your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-600 uppercase font-semibold">
                <tr>
                  <th className="px-4 py-2.5">Attendee</th>
                  <th className="px-4 py-2.5">Department</th>
                  <th className="px-4 py-2.5">Event</th>
                  <th className="px-4 py-2.5">Pass ID</th>
                  <th className="px-4 py-2.5">Amount</th>
                  <th className="px-4 py-2.5">Gate Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTickets.slice(0, 50).map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-slate-900">{t.userName}</p>
                      <p className="text-[10px] text-slate-400">{t.userEmail}</p>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{t.userDepartment}</td>
                    <td className="px-4 py-2.5 text-slate-800 font-medium max-w-[150px] truncate">{t.eventTitle}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600">{t.ticketId}</td>
                    <td className="px-4 py-2.5 font-bold text-indigo-700">{formatCurrency(t.price)}</td>
                    <td className="px-4 py-2.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        t.status === 'used'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}>
                        {t.status === 'used' ? '✓ Checked In' : 'Valid Pass'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

