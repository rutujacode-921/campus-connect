// ─────────────────────────────────────────────────────────
// Events Page
// List/Calendar view, create/edit events, start/stop
// ─────────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
import {
  appCollection as collection,
  appQuery as query,
  appWhere as where,
  appOrderBy as orderBy,
  appOnSnapshot as onSnapshot,
  appAddDoc as addDoc,
  appUpdateDoc as updateDoc,
  appDoc as doc,
  appServerTimestamp as serverTimestamp,
} from '../lib/dataService';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { EVENT_STATUS } from '../utils/constants';
import { canCreateEvent, canControlEventStatus } from '../utils/permissions';
import { formatDateTime, formatCurrency } from '../utils/helpers';
import {
  Plus, Calendar, List, MapPin, Clock, Users, Play, Square,
  Edit, ChevronLeft, ChevronRight,
} from 'lucide-react';
import Modal from '../components/common/Modal';
import EmptyState from '../components/common/EmptyState';
import LoadingSpinner from '../components/common/LoadingSpinner';
import toast from 'react-hot-toast';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isSameMonth, addMonths, subMonths } from 'date-fns';
import { useNavigate } from 'react-router-dom';

export default function EventsPage() {
  const { userData } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('list'); // 'list' or 'calendar'
  const [showForm, setShowForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [calendarMonth, setCalendarMonth] = useState(new Date());

  // Form state
  const [formData, setFormData] = useState({
    title: '', description: '', venue: '', date: '', time: '',
    price: 0, capacity: 100,
  });
  const [submitting, setSubmitting] = useState(false);

  // ── Real-time events listener ─────────────────────────
  useEffect(() => {
    if (!userData?.networkId) return;
    const q = query(collection(db, 'events'), where('networkId', '==', userData.networkId), orderBy('date', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setEvents(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });
    return () => unsubscribe();
  }, [userData?.networkId]);

  // ── Create / Edit event ───────────────────────────────
  async function handleSubmit(e) {
    e.preventDefault();
    if (!formData.title || !formData.venue || !formData.date || !formData.time) {
      toast.error('Please fill in all required fields');
      return;
    }

    setSubmitting(true);
    try {
      const eventData = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        venue: formData.venue.trim(),
        date: formData.date + 'T' + formData.time,
        price: Number(formData.price) || 0,
        capacity: Number(formData.capacity) || 100,
        status: EVENT_STATUS.UPCOMING,
        ticketsSold: 0,
        createdBy: userData.id,
        createdByName: userData.name,
        updatedAt: serverTimestamp(),
      };

      if (editingEvent) {
        // Update existing event
        await updateDoc(doc(db, 'events', editingEvent.id), eventData);
        toast.success('Event updated!');
      } else {
        // Create new event
        eventData.createdAt = serverTimestamp();
        eventData.networkId = userData.networkId;
        eventData.ticketsSold = 0;
        await addDoc(collection(db, 'events'), eventData);
        toast.success('Event created!');
      }

      resetForm();
    } catch (error) {
      toast.error('Failed to save event');
      console.error(error);
    } finally {
      setSubmitting(false);
    }
  }

  // ── Start / Stop event ────────────────────────────────
  async function toggleEventStatus(event) {
    try {
      const newStatus = event.status === EVENT_STATUS.ONGOING
        ? EVENT_STATUS.ENDED
        : EVENT_STATUS.ONGOING;

      await updateDoc(doc(db, 'events', event.id), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
      toast.success(`Event ${newStatus === EVENT_STATUS.ONGOING ? 'started' : 'ended'}!`);
    } catch (error) {
      toast.error('Failed to update event status');
    }
  }

  function resetForm() {
    setFormData({ title: '', description: '', venue: '', date: '', time: '', price: 0, capacity: 100 });
    setEditingEvent(null);
    setShowForm(false);
  }

  function openEditForm(event) {
    const dateStr = event.date ? event.date.split('T')[0] : '';
    const timeStr = event.date ? event.date.split('T')[1] || '' : '';
    setFormData({
      title: event.title,
      description: event.description || '',
      venue: event.venue,
      date: dateStr,
      time: timeStr,
      price: event.price || 0,
      capacity: event.capacity || 100,
    });
    setEditingEvent(event);
    setShowForm(true);
  }

  // Status badge color
  function getStatusBadge(status) {
    const styles = {
      upcoming: 'badge-upcoming',
      ongoing: 'badge-ongoing',
      ended: 'badge-ended',
    };
    return styles[status] || 'badge-upcoming';
  }

  // ── Calendar View helpers ─────────────────────────────
  const monthStart = startOfMonth(calendarMonth);
  const monthEnd = endOfMonth(calendarMonth);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Pad start to align with day of week (Sun=0)
  const startDay = monthStart.getDay();
  const paddedDays = Array(startDay).fill(null).concat(daysInMonth);

  function getEventsForDay(day) {
    return events.filter((e) => {
      const eventDate = new Date(e.date);
      return isSameDay(eventDate, day);
    });
  }

  if (loading) return <LoadingSpinner />;

  return (
    <div className="page-container animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h1 className="section-heading mb-0">Events</h1>
        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex bg-gray-100 rounded-lg p-0.5">
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-md ${viewMode === 'list' ? 'bg-white shadow-sm' : ''}`}
            >
              <List size={18} className={viewMode === 'list' ? 'text-indigo-600' : 'text-gray-400'} />
            </button>
            <button
              onClick={() => setViewMode('calendar')}
              className={`p-1.5 rounded-md ${viewMode === 'calendar' ? 'bg-white shadow-sm' : ''}`}
            >
              <Calendar size={18} className={viewMode === 'calendar' ? 'text-indigo-600' : 'text-gray-400'} />
            </button>
          </div>

          {canCreateEvent(userData?.role) && (
            <button onClick={() => { resetForm(); setShowForm(true); }} className="btn-primary flex items-center gap-1.5 text-sm">
              <Plus size={16} /> New
            </button>
          )}
        </div>
      </div>

      {/* ── List View ────────────────────────────────────── */}
      {viewMode === 'list' && (
        events.length === 0 ? (
          <EmptyState icon={Calendar} title="No events yet" description="Events will appear here." />
        ) : (
          <div className="space-y-3">
            {events.map((event) => (
              <div
                key={event.id}
                className="card hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => navigate(`/events/${event.id}`)}
              >
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-semibold text-gray-900 text-lg">{event.title}</h3>
                  <span className={getStatusBadge(event.status)}>
                    {event.status?.charAt(0).toUpperCase() + event.status?.slice(1)}
                  </span>
                </div>

                {event.description && (
                  <p className="text-sm text-gray-500 mb-3 line-clamp-2">{event.description}</p>
                )}

                <div className="flex flex-wrap gap-3 text-xs text-gray-500 mb-3">
                  <span className="flex items-center gap-1">
                    <MapPin size={14} /> {event.venue}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock size={14} /> {formatDateTime(event.date)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users size={14} /> {event.capacity - (event.ticketsSold || 0)} seats left
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="font-bold text-indigo-600">
                    {formatCurrency(event.price)}
                  </span>

                  {/* Action buttons for authorized roles */}
                  <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                    {canCreateEvent(userData?.role) && (
                      <button
                        onClick={() => openEditForm(event)}
                        className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                      >
                        <Edit size={16} />
                      </button>
                    )}
                    {canControlEventStatus(userData?.role) && event.status !== EVENT_STATUS.ENDED && (
                      <button
                        onClick={() => toggleEventStatus(event)}
                        className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium ${
                          event.status === EVENT_STATUS.ONGOING
                            ? 'bg-red-50 text-red-600 hover:bg-red-100'
                            : 'bg-green-50 text-green-600 hover:bg-green-100'
                        }`}
                      >
                        {event.status === EVENT_STATUS.ONGOING ? (
                          <><Square size={12} /> Stop</>
                        ) : (
                          <><Play size={12} /> Start</>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* ── Calendar View ────────────────────────────────── */}
      {viewMode === 'calendar' && (
        <div className="card">
          {/* Month navigation */}
          <div className="flex items-center justify-between mb-4">
            <button onClick={() => setCalendarMonth(subMonths(calendarMonth, 1))} className="p-1.5 hover:bg-gray-100 rounded-lg">
              <ChevronLeft size={20} />
            </button>
            <h2 className="font-semibold">{format(calendarMonth, 'MMMM yyyy')}</h2>
            <button onClick={() => setCalendarMonth(addMonths(calendarMonth, 1))} className="p-1.5 hover:bg-gray-100 rounded-lg">
              <ChevronRight size={20} />
            </button>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 gap-1 mb-1">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="text-center text-xs font-medium text-gray-400 py-1">{d}</div>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-1">
            {paddedDays.map((day, i) => {
              if (!day) return <div key={`pad-${i}`} />;
              const dayEvents = getEventsForDay(day);
              const isToday = isSameDay(day, new Date());

              return (
                <div
                  key={day.toISOString()}
                  className={`min-h-[48px] p-1 rounded-lg text-center ${
                    isToday ? 'bg-indigo-50 ring-1 ring-indigo-200' : ''
                  }`}
                >
                  <span className={`text-xs ${isToday ? 'font-bold text-indigo-600' : 'text-gray-600'}`}>
                    {format(day, 'd')}
                  </span>
                  {dayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      onClick={() => navigate(`/events/${ev.id}`)}
                      className="text-[10px] bg-indigo-100 text-indigo-700 rounded px-1 py-0.5 mt-0.5 truncate cursor-pointer hover:bg-indigo-200"
                    >
                      {ev.title}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Create/Edit Event Modal ──────────────────────── */}
      <Modal
        open={showForm}
        onClose={resetForm}
        title={editingEvent ? 'Edit Event' : 'New Event'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
            <input type="text" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="input" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="input min-h-[80px]" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Venue *</label>
            <input type="text" value={formData.venue} onChange={(e) => setFormData({ ...formData, venue: e.target.value })} className="input" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
              <input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} className="input" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Time *</label>
              <input type="time" value={formData.time} onChange={(e) => setFormData({ ...formData, time: e.target.value })} className="input" required />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Ticket Price (₹)</label>
              <input type="number" min="0" value={formData.price} onChange={(e) => setFormData({ ...formData, price: e.target.value })} className="input" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Capacity</label>
              <input type="number" min="1" value={formData.capacity} onChange={(e) => setFormData({ ...formData, capacity: e.target.value })} className="input" />
            </div>
          </div>
          <button type="submit" disabled={submitting} className="btn-primary w-full">
            {submitting ? 'Saving...' : editingEvent ? 'Update Event' : 'Create Event'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
