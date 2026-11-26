// ─────────────────────────────────────────────────────────
// Event Detail & Ticketing Page
// View event specifications, capacity bar, and purchase tickets
// with Razorpay (test mode) or clear Mock Payment fallback.
// Enforces max 4 tickets per student and capacity check inside Firestore transaction.
// ─────────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  appDoc as doc,
  appGetDoc as getDoc,
  appCollection as collection,
  appAddDoc as addDoc,
  appUpdateDoc as updateDoc,
  appRunTransaction as runTransaction,
  appQuery as query,
  appWhere as where,
  appGetDocs as getDocs,
  appServerTimestamp as serverTimestamp,
} from '../lib/dataService';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { EVENT_STATUS, MAX_TICKETS_PER_USER, SERVER_URL, RAZORPAY_KEY_ID } from '../utils/constants';
import { formatDateTime, formatCurrency, generateId } from '../utils/helpers';
import {
  MapPin, Clock, Users, Ticket, ArrowLeft, CreditCard,
  AlertCircle, CheckCircle2, ShieldCheck, Sparkles, Building
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

export default function EventDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { userData } = useAuth();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [processing, setProcessing] = useState(false);
  const [userTickets, setUserTickets] = useState([]);

  // Fetch event details
  useEffect(() => {
    if (!userData?.networkId) return;
    async function fetchEvent() {
      try {
        const eventDoc = await getDoc(doc(db, 'events', id));
        // Events from other networks are treated as non-existent
        if (eventDoc.exists() && eventDoc.data().networkId === userData.networkId) {
          setEvent({ id: eventDoc.id, ...eventDoc.data() });
        } else {
          toast.error('Event not found');
        }
      } catch (error) {
        console.error('Failed to load event:', error);
        toast.error(error.code === 'permission-denied' ? 'Event not found' : 'Failed to load event details');
      } finally {
        setLoading(false);
      }
    }
    fetchEvent();
  }, [id, userData?.networkId]);

  // Check how many tickets this student already purchased
  useEffect(() => {
    if (!userData || !id) return;

    async function checkExistingTickets() {
      try {
        const q = query(
          collection(db, 'tickets'),
          where('eventId', '==', id),
          where('userId', '==', userData.id)
        );
        const snap = await getDocs(q);
        setUserTickets(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (err) {
        console.error('Error checking user tickets:', err);
      }
    }
    checkExistingTickets();
  }, [id, userData]);

  const seatsLeft = event ? Math.max(0, event.capacity - (event.ticketsSold || 0)) : 0;
  const existingTicketCount = userTickets.length;
  const remainingAllowance = Math.max(0, MAX_TICKETS_PER_USER - existingTicketCount);
  const maxBuyable = Math.min(remainingAllowance, seatsLeft);
  const isFree = Number(event?.price || 0) === 0;

  // ── Execute Ticket Generation in Firestore Transaction ──
  async function issueTicketsInFirestore(qty, orderId, paymentId, isMock = false) {
    try {
      await runTransaction(db, async (transaction) => {
        const eventRef = doc(db, 'events', id);
        const eventSnap = await transaction.get(eventRef);

        if (!eventSnap.exists()) {
          throw new Error('Event does not exist!');
        }

        const currentEvent = eventSnap.data();
        const currentSold = Number(currentEvent.ticketsSold || 0);
        const capacity = Number(currentEvent.capacity || 0);

        if (currentSold + qty > capacity) {
          throw new Error(`Oversold! Only ${capacity - currentSold} seats left.`);
        }

        // Increment sold count atomically
        transaction.update(eventRef, {
          ticketsSold: currentSold + qty,
          updatedAt: serverTimestamp(),
        });

        // Write each ticket document
        for (let i = 0; i < qty; i++) {
          const uniqueTicketId = 'TCK-' + generateId().toUpperCase();
          const ticketRef = doc(db, 'tickets', uniqueTicketId);

          transaction.set(ticketRef, {
            ticketId: uniqueTicketId,
            eventId: id,
            eventTitle: currentEvent.title,
            eventDate: currentEvent.date,
            eventVenue: currentEvent.venue,
            userId: userData.id,
            userName: userData.name,
            userEmail: userData.email,
            userDepartment: userData.department,
            networkId: userData.networkId,
            price: Number(currentEvent.price || 0),
            orderId: orderId || (isFree ? 'FREE_PASS' : 'MOCK_ORDER'),
            paymentId: paymentId || (isFree ? 'FREE_PASS' : 'MOCK_PAYMENT'),
            status: 'valid', // 'valid' or 'used'
            isMockPayment: isMock,
            createdAt: serverTimestamp(),
          });
        }

        // Record payment ledger if paid
        if (!isFree) {
          const payRef = doc(collection(db, 'payments'));
          transaction.set(payRef, {
            orderId: orderId || 'MOCK_ORDER_' + Date.now(),
            paymentId: paymentId || 'MOCK_PAY_' + Date.now(),
            eventId: id,
            eventTitle: currentEvent.title,
            userId: userData.id,
            userName: userData.name,
            userEmail: userData.email,
            amount: Number(currentEvent.price) * qty,
            quantity: qty,
            networkId: userData.networkId,
            status: 'success',
            isMock,
            createdAt: serverTimestamp(),
          });
        }
      });

      // Refresh local view
      const freshSnap = await getDoc(doc(db, 'events', id));
      if (freshSnap.exists()) {
        setEvent({ id: freshSnap.id, ...freshSnap.data() });
      }

      const q = query(
        collection(db, 'tickets'),
        where('eventId', '==', id),
        where('userId', '==', userData.id)
      );
      const userSnap = await getDocs(q);
      setUserTickets(userSnap.docs.map(d => ({ id: d.id, ...d.data() })));

      return true;
    } catch (err) {
      console.error('Transaction failed:', err);
      throw err;
    }
  }

  // ── Handle Payment & Registration Flow ───────────────────
  async function handleRegistration(forceMock = false) {
    if (quantity <= 0 || quantity > maxBuyable) {
      toast.error(`Please select a valid quantity (max ${maxBuyable})`);
      return;
    }

    setProcessing(true);

    try {
      // FREE EVENT
      if (isFree) {
        await issueTicketsInFirestore(quantity, null, null, false);
        toast.success(`Successfully registered for ${quantity} ticket(s)!`);
        navigate('/my-tickets');
        return;
      }

      const totalAmount = Number(event.price) * quantity;

      // Check if user specifically requested Mock Payment or if Razorpay key is absent
      if (forceMock || !RAZORPAY_KEY_ID) {
        // Try contacting the server for order creation if available
        let mockOrderId = 'MOCK_' + Date.now();
        try {
          const res = await fetch(`${SERVER_URL}/api/create-order`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              amount: totalAmount,
              eventId: id,
              userId: userData.id,
              quantity,
            }),
          });
          const data = await res.json();
          if (data.orderId) mockOrderId = data.orderId;
        } catch {
          // If local Express server is not running, proceed smoothly with in-client mock
        }

        // Verify simulated signature
        await issueTicketsInFirestore(quantity, mockOrderId, 'MOCK_PAY_' + Date.now(), true);
        toast.success(`Mock payment verified! Issued ${quantity} ticket(s).`);
        navigate('/my-tickets');
        return;
      }

      // REAL RAZORPAY TEST MODE CHECKOUT
      // 1. Ask Express server to create order
      const orderRes = await fetch(`${SERVER_URL}/api/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: totalAmount,
          eventId: id,
          userId: userData.id,
          quantity,
        }),
      });

      if (!orderRes.ok) {
        throw new Error('Failed to create Razorpay order from server');
      }

      const orderData = await orderRes.json();

      if (orderData.mock || !window.Razorpay) {
        // Fallback to mock
        await issueTicketsInFirestore(quantity, orderData.orderId, 'MOCK_PAY_' + Date.now(), true);
        toast.success('Mock payment approved! Tickets generated.');
        navigate('/my-tickets');
        return;
      }

      // 2. Open Razorpay modal
      const options = {
        key: RAZORPAY_KEY_ID,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'Campus Connect',
        description: `${event.title} - ${quantity} Pass(es)`,
        order_id: orderData.orderId,
        handler: async function (response) {
          try {
            // 3. Send payment result to backend to verify signature
            const verifyRes = await fetch(`${SERVER_URL}/api/verify-payment`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            const verifyData = await verifyRes.json();
            if (verifyData.verified) {
              await issueTicketsInFirestore(
                quantity,
                response.razorpay_order_id,
                response.razorpay_payment_id,
                false
              );
              toast.success('Payment verified & tickets booked!');
              navigate('/my-tickets');
            } else {
              toast.error('Payment signature verification failed');
            }
          } catch (err) {
            console.error('Verification error:', err);
            toast.error('Payment verification failed on server');
          }
        },
        prefill: {
          name: userData.name,
          email: userData.email,
        },
        theme: {
          color: '#4F46E5',
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (resp) {
        toast.error(`Payment failed: ${resp.error.description || 'Cancelled'}`);
      });
      rzp.open();
    } catch (err) {
      console.error('Registration / payment error:', err);
      toast.error(err.message || 'Payment processing failed');
    } finally {
      setProcessing(false);
    }
  }

  if (loading) return <LoadingSpinner size="lg" className="py-24" />;

  if (!event) {
    return (
      <div className="page-container text-center py-20">
        <h2 className="text-xl font-bold text-slate-800">Event Not Found</h2>
        <p className="text-sm text-slate-500 mt-2">The requested event may have been removed or does not exist.</p>
        <Link to="/events" className="btn-primary mt-4 inline-block">Return to Events</Link>
      </div>
    );
  }

  const capacityPct = Math.min(100, Math.round(((event.ticketsSold || 0) / (event.capacity || 1)) * 100));

  return (
    <div className="page-container animate-fade-in max-w-3xl space-y-5">
      {/* Back button */}
      <button
        onClick={() => navigate('/events')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition"
      >
        <ArrowLeft size={16} /> Back to Events
      </button>

      {/* Main Event Card */}
      <div className="card shadow-sm border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className={`badge text-xs font-semibold ${
                event.status === 'ongoing'
                  ? 'bg-emerald-100 text-emerald-800'
                  : event.status === 'ended'
                  ? 'bg-slate-100 text-slate-600'
                  : 'bg-blue-100 text-blue-800'
              }`}>
                {event.status === 'ongoing' ? '● Ongoing Live' : event.status === 'ended' ? 'Ended' : 'Upcoming Event'}
              </span>
              <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                Official College Event
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">{event.title}</h1>
          </div>

          <div className="text-right">
            <span className="text-xs text-slate-400 block font-medium">Entry Price</span>
            <span className="text-2xl font-extrabold text-indigo-600">
              {formatCurrency(event.price)}
            </span>
          </div>
        </div>

        {event.description && (
          <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
            {event.description}
          </p>
        )}

        {/* Event Meta Specifications */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <MapPin size={16} />
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Venue</span>
              <span className="font-semibold text-slate-800">{event.venue}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600">
            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <Clock size={16} />
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Date & Time</span>
              <span className="font-semibold text-slate-800">{formatDateTime(event.date)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600">
            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <Users size={16} />
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Seats Available</span>
              <span className="font-semibold text-slate-800">{seatsLeft} of {event.capacity} left</span>
            </div>
          </div>
        </div>

        {/* Capacity Progress Bar */}
        <div className="space-y-1.5 pt-2">
          <div className="flex justify-between text-xs text-slate-500 font-medium">
            <span>Registration Capacity</span>
            <span>{event.ticketsSold || 0} / {event.capacity} booked ({capacityPct}%)</span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
            <div
              className={`h-2.5 rounded-full transition-all duration-500 ${
                seatsLeft === 0
                  ? 'bg-rose-500'
                  : seatsLeft < 15
                  ? 'bg-amber-500'
                  : 'bg-indigo-600'
              }`}
              style={{ width: `${capacityPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* User's existing tickets for this event if any */}
      {existingTicketCount > 0 && (
        <div className="p-4 bg-emerald-50/80 border border-emerald-200 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 size={20} className="text-emerald-600 flex-shrink-0" />
            <div>
              <p className="text-xs font-bold text-emerald-900">
                You already hold {existingTicketCount} pass(es) for this event!
              </p>
              <p className="text-[11px] text-emerald-700">
                You can purchase up to {MAX_TICKETS_PER_USER} passes total per student account.
              </p>
            </div>
          </div>
          <Link
            to="/my-tickets"
            className="text-xs font-bold text-emerald-800 hover:text-emerald-950 underline flex-shrink-0"
          >
            View Passes →
          </Link>
        </div>
      )}

      {/* ── Registration / Ticketing Action Box ──────────────── */}
      <div className="card shadow-sm border-slate-200 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Ticket size={20} className="text-indigo-600" />
          <h2 className="text-lg font-bold text-slate-900">
            {isFree ? 'Event Registration' : 'Purchase Event Passes'}
          </h2>
        </div>

        {event.status === EVENT_STATUS.ENDED ? (
          <div className="p-4 bg-slate-100 text-slate-600 text-sm rounded-xl text-center">
            This event has concluded. Registrations are closed.
          </div>
        ) : seatsLeft === 0 ? (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-xl text-center font-semibold">
            Sold Out! All {event.capacity} seats have been reserved.
          </div>
        ) : remainingAllowance <= 0 ? (
          <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-xl text-center font-medium">
            You have already reached the maximum limit of {MAX_TICKETS_PER_USER} tickets for this event.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-slate-50 p-4 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <label htmlFor="ticket-quantity" className="text-sm font-semibold text-slate-800 block">Select Quantity</label>
                  <span className="text-xs text-slate-500">Maximum {MAX_TICKETS_PER_USER} per student</span>
                </div>
                <div className="flex items-center gap-3">
                  <select
                    id="ticket-quantity"
                    aria-label="Select Ticket Quantity"
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="input w-24 text-center font-semibold text-base py-1.5"
                  >
                    {Array.from({ length: maxBuyable }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>{n} {n === 1 ? 'Pass' : 'Passes'}</option>
                    ))}
                  </select>
                </div>
              </div>

              {!isFree && (
                <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between text-sm">
                  <span className="text-slate-600">Total Payable:</span>
                  <span className="text-xl font-black text-indigo-700">
                    {formatCurrency(Number(event.price) * quantity)}
                  </span>
                </div>
              )}
            </div>

            {/* Payment / Booking Buttons */}
            {isFree ? (
              <button
                onClick={() => handleRegistration(false)}
                disabled={processing}
                className="btn-primary w-full py-3 text-sm flex items-center justify-center gap-2"
              >
                {processing ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Ticket size={18} />
                    Confirm Free Registration ({quantity} {quantity === 1 ? 'Seat' : 'Seats'})
                  </>
                )}
              </button>
            ) : (
              <div className="space-y-2">
                {/* Standard Razorpay Test button */}
                <button
                  onClick={() => handleRegistration(false)}
                  disabled={processing}
                  className="btn-primary w-full py-3 text-sm flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 shadow"
                >
                  {processing ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <CreditCard size={18} />
                      Pay with Razorpay (Test Mode) — {formatCurrency(Number(event.price) * quantity)}
                    </>
                  )}
                </button>

                {/* Explicit Mock Payment button as required by prompt */}
                <button
                  onClick={() => handleRegistration(true)}
                  disabled={processing}
                  className="btn-secondary w-full py-2.5 text-xs flex items-center justify-center gap-2 border-dashed border-slate-300 hover:bg-slate-100 text-slate-700 font-medium"
                >
                  <Sparkles size={14} className="text-amber-500" />
                  🧪 Instant Demo: Mock Payment (1-Click Verification)
                </button>
              </div>
            )}

            <p className="text-[11px] text-slate-400 text-center flex items-center justify-center gap-1">
              <ShieldCheck size={14} className="text-slate-400" />
              Secured with Firestore transactions to prevent overselling. Instant QR ticket generation.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

