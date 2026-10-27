// ─────────────────────────────────────────────────────────
// My Tickets Page
// Shows the student's purchased/registered tickets with QR codes,
// event details, status badge (Valid vs Used), and ticket ID.
// ─────────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  appCollection as collection,
  appQuery as query,
  appWhere as where,
  appOrderBy as orderBy,
  appGetDocs as getDocs,
  appOnSnapshot as onSnapshot,
} from '../lib/dataService';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { formatDateTime, formatCurrency } from '../utils/helpers';
import {
  Ticket, MapPin, Clock, CalendarDays, CheckCircle2,
  AlertTriangle, ArrowRight, Download, Share2
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import EmptyState from '../components/common/EmptyState';
import LoadingSpinner from '../components/common/LoadingSpinner';

export default function MyTicketsPage() {
  const { userData } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'valid', 'used'

  useEffect(() => {
    if (!userData) return;

    const q = query(
      collection(db, 'tickets'),
      where('userId', '==', userData.id),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setTickets(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, (err) => {
      console.error('Tickets fetch error:', err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [userData]);

  const filteredTickets = tickets.filter(t => {
    if (activeTab === 'valid') return t.status === 'valid';
    if (activeTab === 'used') return t.status === 'used';
    return true;
  });

  if (loading) return <LoadingSpinner size="lg" className="py-24" />;

  return (
    <div className="page-container animate-fade-in max-w-3xl space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="section-heading mb-0">My Event Passes</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Present your QR code pass at the venue entrance for gate verification.
          </p>
        </div>

        {/* Filter chips */}
        <div className="flex bg-slate-100 p-0.5 rounded-lg text-xs self-start sm:self-auto">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1 rounded-md font-medium transition ${
              activeTab === 'all' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600'
            }`}
          >
            All ({tickets.length})
          </button>
          <button
            onClick={() => setActiveTab('valid')}
            className={`px-3 py-1 rounded-md font-medium transition ${
              activeTab === 'valid' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600'
            }`}
          >
            Active ({tickets.filter(t => t.status === 'valid').length})
          </button>
          <button
            onClick={() => setActiveTab('used')}
            className={`px-3 py-1 rounded-md font-medium transition ${
              activeTab === 'used' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600'
            }`}
          >
            Used ({tickets.filter(t => t.status === 'used').length})
          </button>
        </div>
      </div>

      {filteredTickets.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title={activeTab === 'all' ? 'No tickets yet' : `No ${activeTab} passes`}
          description={
            activeTab === 'all'
              ? 'Browse campus events and register or purchase your tickets to generate instant QR gate passes.'
              : 'You do not have any passes in this category.'
          }
          action={
            <Link to="/events" className="btn-primary text-xs flex items-center gap-1.5">
              <CalendarDays size={14} /> Explore Events
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredTickets.map((ticket) => {
            const isValid = ticket.status === 'valid';
            const qrPayload = JSON.stringify({
              ticketId: ticket.ticketId,
              eventId: ticket.eventId,
              userId: ticket.userId,
            });

            return (
              <div
                key={ticket.id}
                className={`card border-slate-200 overflow-hidden shadow-sm relative transition ${
                  !isValid ? 'opacity-70 bg-slate-50' : 'bg-white'
                }`}
              >
                {/* Top header strip */}
                <div className={`px-4 py-2 flex items-center justify-between text-xs font-semibold ${
                  isValid ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  <span className="flex items-center gap-1.5 font-mono">
                    <Ticket size={14} /> {ticket.ticketId}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    isValid ? 'bg-emerald-400 text-slate-950' : 'bg-slate-400 text-white'
                  }`}>
                    {isValid ? '✓ VALID PASS' : 'ALREADY USED'}
                  </span>
                </div>

                <div className="p-4 flex flex-col md:flex-row items-center gap-5">
                  {/* QR Code Container */}
                  <div className="flex flex-col items-center justify-center p-3 bg-white rounded-xl border border-slate-200 shadow-sm flex-shrink-0">
                    <QRCodeSVG
                      value={qrPayload}
                      size={150}
                      level="H"
                      includeMargin
                      className={!isValid ? 'filter grayscale opacity-40' : ''}
                    />
                    <span className="text-[10px] text-slate-400 mt-1 font-mono tracking-wider">
                      SCAN FOR ENTRY
                    </span>
                  </div>

                  {/* Pass Meta */}
                  <div className="flex-1 space-y-2 text-center md:text-left w-full">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-1">
                      <h3 className="font-bold text-slate-900 text-lg">
                        {ticket.eventTitle}
                      </h3>
                      <span className="font-extrabold text-indigo-600 text-base">
                        {ticket.price ? formatCurrency(ticket.price) : 'Free Pass'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 pt-1">
                      <div className="flex items-center justify-center md:justify-start gap-1.5">
                        <MapPin size={14} className="text-slate-400" />
                        <span>{ticket.eventVenue}</span>
                      </div>
                      <div className="flex items-center justify-center md:justify-start gap-1.5">
                        <Clock size={14} className="text-slate-400" />
                        <span>{formatDateTime(ticket.eventDate)}</span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <div>
                        Pass Holder: <strong className="text-slate-700">{ticket.userName}</strong> ({ticket.userDepartment})
                      </div>
                      {ticket.isMockPayment && (
                        <span className="text-amber-600 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 font-medium">
                          Demo Mock Payment
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Used ticket timestamp notice */}
                {!isValid && ticket.checkedInAt && (
                  <div className="bg-slate-100 px-4 py-1.5 text-center text-xs text-slate-500 border-t border-slate-200">
                    Gate Checked In on: {formatDateTime(ticket.checkedInAt)} by {ticket.checkedInByName || 'Staff'}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

