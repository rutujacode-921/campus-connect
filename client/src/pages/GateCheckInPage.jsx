// ─────────────────────────────────────────────────────────
// Gate Check-In & QR Scanner Page
// Role restricted to: Faculty, HOD, Principal.
// Scans attendee QR code with device camera or manual Ticket ID input.
// Validates against Firestore and marks ticket as 'used'.
// Displays bold visual feedback: Green "Valid - Admitted" or Red "Already Used / Invalid".
// ─────────────────────────────────────────────────────────
import { useState, useEffect, useRef } from 'react';
import {
  appDoc as doc,
  appGetDoc as getDoc,
  appUpdateDoc as updateDoc,
  appServerTimestamp as serverTimestamp,
  appQuery as query,
  appCollection as collection,
  appWhere as where,
  appGetDocs as getDocs,
} from '../lib/dataService';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Html5Qrcode } from 'html5-qrcode';
import {
  QrCode, CheckCircle2, XCircle, AlertTriangle, Camera,
  RefreshCw, Search, ShieldCheck, UserCheck, Calendar
} from 'lucide-react';
import { formatDateTime } from '../utils/helpers';
import toast from 'react-hot-toast';

export default function GateCheckInPage() {
  const { userData } = useAuth();

  const [scanning, setScanning] = useState(false);
  const [manualId, setManualId] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  // scanResult shape: { status: 'valid' | 'already_used' | 'invalid', ticket: object, message: string }

  const html5QrCodeRef = useRef(null);

  // Initialize and clean up camera scanner
  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, []);

  async function startScanner() {
    try {
      setScanResult(null);
      setScanning(true);

      const html5QrCode = new Html5Qrcode('qr-reader-container');
      html5QrCodeRef.current = html5QrCode;

      const config = {
        fps: 10,
        qrbox: { width: 250, height: 250 },
        aspectRatio: 1.0,
      };

      await html5QrCode.start(
        { facingMode: 'environment' },
        config,
        (decodedText) => {
          // Successfully scanned a QR
          stopScanner();
          handleQrDecoded(decodedText);
        },
        (errorMessage) => {
          // Scanner frame error, normal while looking for QR
        }
      );
    } catch (err) {
      console.warn('Camera start error:', err);
      toast.error('Unable to start camera. Please ensure camera permissions are granted or use manual entry.');
      setScanning(false);
    }
  }

  async function stopScanner() {
    if (html5QrCodeRef.current) {
      try {
        if (html5QrCodeRef.current.isScanning) {
          await html5QrCodeRef.current.stop();
        }
        html5QrCodeRef.current.clear();
      } catch (err) {
        console.warn('Stop scanner notice:', err);
      }
      html5QrCodeRef.current = null;
    }
    setScanning(false);
  }

  // Parse decoded QR data or ticket ID
  function handleQrDecoded(rawText) {
    let ticketId = rawText.trim();

    try {
      const parsed = JSON.parse(rawText);
      if (parsed.ticketId) {
        ticketId = parsed.ticketId;
      }
    } catch {
      // It was raw string ID
    }

    verifyTicketById(ticketId);
  }

  // ── Core Verification & Check-in Logic ───────────────────
  async function verifyTicketById(ticketId) {
    if (!ticketId) return;

    setVerifying(true);
    setScanResult(null);

    try {
      const cleanId = ticketId.trim();
      let ticketRef = doc(db, 'tickets', cleanId);
      // Firestore rules reject reads of other networks' tickets – treat as not found
      let ticketSnap = await getDoc(ticketRef).catch(() => ({ exists: () => false }));

      // If not found by direct doc ID, query by ticketId field
      if (!ticketSnap.exists()) {
        const q = query(collection(db, 'tickets'), where('networkId', '==', userData.networkId), where('ticketId', '==', cleanId));
        const querySnap = await getDocs(q);
        if (!querySnap.empty) {
          ticketSnap = querySnap.docs[0];
          ticketRef = doc(db, 'tickets', ticketSnap.id);
        }
      }

      // A pass from another network is treated as non-existent
      if (ticketSnap.exists() && ticketSnap.data().networkId !== userData.networkId) {
        ticketSnap = { exists: () => false };
      }

      if (!ticketSnap.exists()) {
        setScanResult({
          status: 'invalid',
          message: `Ticket ID "${cleanId}" does not exist in the system!`,
          ticket: null,
        });
        toast.error('Invalid Ticket ID');
        return;
      }

      const ticketData = ticketSnap.data();

      // Case 1: Already used ticket
      if (ticketData.status === 'used') {
        setScanResult({
          status: 'already_used',
          message: 'This pass has ALREADY BEEN CHECKED IN!',
          ticket: ticketData,
        });
        toast.error('Entry Denied: Pass Already Used');
        return;
      }

      // Case 2: Valid ticket -> Mark as used in Firestore!
      await updateDoc(ticketRef, {
        status: 'used',
        checkedInAt: serverTimestamp(),
        checkedInBy: userData.id,
        checkedInByName: userData.name,
      });

      setScanResult({
        status: 'valid',
        message: 'PASS VALIDATED! ENTRY PERMITTED.',
        ticket: {
          ...ticketData,
          status: 'used',
          checkedInAt: new Date(),
        },
      });

      toast.success('Gate Check-in Approved!');
    } catch (err) {
      console.error('Verification error:', err);
      setScanResult({
        status: 'invalid',
        message: 'Failed to verify ticket: ' + err.message,
        ticket: null,
      });
    } finally {
      setVerifying(false);
      setManualId('');
    }
  }

  function handleManualSubmit(e) {
    e.preventDefault();
    if (!manualId.trim()) {
      toast.error('Please enter a Ticket ID');
      return;
    }
    verifyTicketById(manualId.trim());
  }

  function resetCheckIn() {
    setScanResult(null);
    setManualId('');
  }

  return (
    <div className="page-container animate-fade-in max-w-2xl space-y-5">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <ShieldCheck className="text-indigo-600" size={24} />
          <h1 className="section-heading mb-0">Gate Pass Check-In</h1>
        </div>
        <p className="text-xs text-slate-500">
          Official entrance portal for verifying attendee QR tickets at campus gates.
        </p>
      </div>

      {/* ── Big Result Card (Screen feedback) ──────────────── */}
      {scanResult && (
        <div
          className={`card p-6 border-2 text-center rounded-2xl shadow-lg transition-all animate-fade-in ${
            scanResult.status === 'valid'
              ? 'bg-emerald-50/90 border-emerald-500 text-emerald-950'
              : scanResult.status === 'already_used'
              ? 'bg-amber-50/90 border-amber-500 text-amber-950'
              : 'bg-rose-50/90 border-rose-500 text-rose-950'
          }`}
        >
          {/* Status Icon */}
          <div className="mb-3 flex justify-center">
            {scanResult.status === 'valid' && (
              <div className="w-20 h-20 bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-md animate-bounce">
                <CheckCircle2 size={48} />
              </div>
            )}
            {scanResult.status === 'already_used' && (
              <div className="w-20 h-20 bg-amber-500 text-white rounded-full flex items-center justify-center shadow-md">
                <AlertTriangle size={48} />
              </div>
            )}
            {scanResult.status === 'invalid' && (
              <div className="w-20 h-20 bg-rose-500 text-white rounded-full flex items-center justify-center shadow-md">
                <XCircle size={48} />
              </div>
            )}
          </div>

          <h2 className="text-2xl font-black uppercase tracking-wide">
            {scanResult.status === 'valid'
              ? 'ENTRY ALLOWED'
              : scanResult.status === 'already_used'
              ? 'ALREADY USED'
              : 'INVALID PASS'}
          </h2>

          <p className="text-sm font-semibold mt-1 opacity-90">
            {scanResult.message}
          </p>

          {/* Attendee Details when available */}
          {scanResult.ticket && (
            <div className="mt-4 pt-4 border-t border-black/10 text-left bg-white/70 p-4 rounded-xl text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Attendee Name:</span>
                <span className="font-bold text-slate-900">{scanResult.ticket.userName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Department:</span>
                <span className="font-semibold text-slate-800">{scanResult.ticket.userDepartment}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Event:</span>
                <span className="font-bold text-indigo-700">{scanResult.ticket.eventTitle}</span>
              </div>
              <div className="flex justify-between font-mono">
                <span className="text-slate-500">Pass ID:</span>
                <span className="font-bold text-slate-800">{scanResult.ticket.ticketId}</span>
              </div>
              {scanResult.ticket.checkedInAt && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Gate Admitted:</span>
                  <span className="font-medium text-slate-700">{formatDateTime(scanResult.ticket.checkedInAt)}</span>
                </div>
              )}
            </div>
          )}

          {/* Action button */}
          <button
            onClick={resetCheckIn}
            className={`mt-5 w-full py-3 rounded-xl font-bold text-white shadow-md transition ${
              scanResult.status === 'valid'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : scanResult.status === 'already_used'
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-rose-600 hover:bg-rose-700'
            }`}
          >
            Scan Next Attendee
          </button>
        </div>
      )}

      {/* ── Camera Scanner Box ─────────────────────────────── */}
      {!scanResult && (
        <div className="card border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Camera size={18} className="text-indigo-600" />
              Camera QR Scanner
            </h2>
            {scanning && (
              <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
                Camera Active
              </span>
            )}
          </div>

          {/* QR Video Viewport */}
          <div className="relative bg-slate-900 rounded-xl overflow-hidden min-h-[260px] flex items-center justify-center">
            <div id="qr-reader-container" className="w-full"></div>

            {!scanning && (
              <div className="text-center p-6 text-white space-y-3">
                <QrCode size={48} className="mx-auto text-indigo-400 opacity-80" />
                <p className="text-xs text-slate-300 max-w-xs">
                  Tap below to launch your camera and scan the student's pass.
                </p>
                <button
                  type="button"
                  onClick={startScanner}
                  className="btn-primary text-xs py-2 px-5 inline-flex items-center gap-1.5 shadow"
                >
                  <Camera size={16} /> Open Camera Scanner
                </button>
              </div>
            )}
          </div>

          {scanning && (
            <button
              type="button"
              onClick={stopScanner}
              className="btn-secondary w-full text-xs text-rose-600 border-rose-200 hover:bg-rose-50"
            >
              Cancel Camera
            </button>
          )}
        </div>
      )}

      {/* ── Manual Ticket ID Entry Fallback ─────────────────── */}
      {!scanResult && (
        <div className="card border-slate-200 p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Search size={18} className="text-indigo-600" />
            Manual Pass ID Verification
          </h2>
          <p className="text-xs text-slate-500">
            If the attendee's phone screen is cracked or camera is unavailable, enter their Pass ID:
          </p>

          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <input
              type="text"
              value={manualId}
              onChange={(e) => setManualId(e.target.value)}
              placeholder="e.g. TCK-M1N7..."
              className="input font-mono uppercase text-sm"
            />
            <button
              type="submit"
              disabled={verifying || !manualId.trim()}
              className="btn-primary flex-shrink-0 text-xs px-4"
            >
              {verifying ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                'Verify & Admit'
              )}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

