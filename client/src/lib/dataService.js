// ─────────────────────────────────────────────────────────
// Campus Connect – Universal Data & Auth Service Layer
// Seamlessly delegates to Real Firebase when valid keys exist,
// or operates with a 100% functional, reactive LocalStorage database
// when demo/offline keys are used.
// ─────────────────────────────────────────────────────────
import * as realAuth from 'firebase/auth';
import * as realFirestore from 'firebase/firestore';
import { auth as fbAuth, db as fbDb } from './firebase';

// Detect if we should use Mock Mode
const apiKey = import.meta.env.VITE_FIREBASE_API_KEY || '';
export const isMockMode = !apiKey || apiKey === 'demo-key' || apiKey.includes('demo');

if (isMockMode) {
  console.log('🧪 Campus Connect: Instant Offline Demo Mode active (Local Reactive Store). Real Firebase keys will be used if set in .env.');
}

// ─────────────────────────────────────────────────────────
// MOCK REACTIVE STORE (LocalStorage backed)
// ─────────────────────────────────────────────────────────
// v2: records carry a networkId (private networks / "Add Members" feature)
const STORAGE_KEY = 'campus_connect_mock_db_v2';
const AUTH_KEY = 'campus_connect_mock_auth_v2';

// All built-in demo accounts and content belong to the demo principal's network
export const DEMO_NETWORK_ID = 'demo_principal_01';
const DEMO_PHONES = {
  demo_principal_01: '+919000000001',
  demo_hod_01: '+919000000002',
  demo_faculty_01: '+919000000003',
  demo_student_01: '+919000000004',
  demo_student_02: '+919000000005',
};
const LISTENERS = new Set();

function loadStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn('Storage read warning:', e);
  }
  return initDefaultStorage();
}

function saveStorage(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    notifyListeners();
  } catch (e) {
    console.warn('Storage write warning:', e);
  }
}

function notifyListeners() {
  for (const listener of LISTENERS) {
    try {
      listener();
    } catch (e) {
      console.error('Listener notification error:', e);
    }
  }
}

// Initial Seed Data for immediate testing without setup
function initDefaultStorage() {
  const initial = {
    users: {
      'demo_principal_01': {
        id: 'demo_principal_01',
        name: 'Dr. Arthur Sterling',
        email: 'principal@college.edu',
        password: 'password123',
        role: 'principal',
        department: 'All Departments',
        createdAt: new Date().toISOString(),
      },
      'demo_hod_01': {
        id: 'demo_hod_01',
        name: 'Prof. Ananya Sen',
        email: 'hod.cs@college.edu',
        password: 'password123',
        role: 'hod',
        department: 'Computer Science',
        createdAt: new Date().toISOString(),
      },
      'demo_faculty_01': {
        id: 'demo_faculty_01',
        name: 'Dr. Rajesh Verma',
        email: 'faculty.cs@college.edu',
        password: 'password123',
        role: 'faculty',
        department: 'Computer Science',
        createdAt: new Date().toISOString(),
      },
      'demo_student_01': {
        id: 'demo_student_01',
        name: 'Rahul Sharma',
        email: 'rahul.cs@college.edu',
        password: 'password123',
        role: 'student',
        department: 'Computer Science',
        createdAt: new Date().toISOString(),
      },
      'demo_student_02': {
        id: 'demo_student_02',
        name: 'Sneha Patel',
        email: 'sneha.it@college.edu',
        password: 'password123',
        role: 'student',
        department: 'IT',
        createdAt: new Date().toISOString(),
      },
    },
    announcements: {
      'ann_01': {
        id: 'ann_01',
        title: 'End-Semester Examination Schedule Declared',
        message: 'The final examination timetable for all undergraduate and postgraduate engineering branches has been published. Hall tickets will be downloadable next Monday from the student portal. Attendance below 75% requires prior dean approval.',
        target: 'All Departments',
        important: true,
        postedBy: 'demo_principal_01',
        postedByName: 'Dr. Arthur Sterling',
        postedByRole: 'principal',
        department: 'All Departments',
        createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
      },
      'ann_02': {
        id: 'ann_02',
        title: 'Computer Science Hackathon & Project Expo 2026',
        message: 'Registrations are now open for the Annual CS Department Hackathon. Teams of 2 to 4 members may register. Cash prizes worth ₹75,000 to be won. Industry mentors from Microsoft and Google will be judging.',
        target: 'Computer Science',
        important: true,
        postedBy: 'demo_hod_01',
        postedByName: 'Prof. Ananya Sen',
        postedByRole: 'hod',
        department: 'Computer Science',
        createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
      },
      'ann_03': {
        id: 'ann_03',
        title: 'IT Lab Maintenance Notice & Cloud Migration',
        message: 'The Advanced Networking and Cloud Computing lab in Block C will remain closed this Saturday from 9 AM to 3 PM for scheduled high-speed server upgrades.',
        target: 'IT',
        important: false,
        postedBy: 'demo_faculty_01',
        postedByName: 'Dr. Rajesh Verma',
        postedByRole: 'faculty',
        department: 'Computer Science',
        createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
      },
    },
    events: {
      'evt_01': {
        id: 'evt_01',
        title: 'Dandiya Night 2026',
        description: 'The biggest traditional cultural night of the season! Join with your friends in traditional attire for lively garba and dandiya beats, food stalls, and best-dressed prizes.',
        venue: 'College Main Amphitheatre & Grounds',
        date: '2026-11-14T18:30',
        price: 150,
        capacity: 250,
        ticketsSold: 3,
        status: 'upcoming',
        createdBy: 'demo_principal_01',
        createdByName: 'Dr. Arthur Sterling',
        createdAt: new Date().toISOString(),
      },
      'evt_02': {
        id: 'evt_02',
        title: 'Campus DJ Night & EDM Fest',
        description: 'An electrifying musical evening featuring renowned guest DJs, high-energy sound systems, and laser shows. Gates open at 6:30 PM. Only valid ticket holders will be admitted.',
        venue: 'Sports Complex Indoor Arena',
        date: '2026-11-20T19:00',
        price: 200,
        capacity: 300,
        ticketsSold: 5,
        status: 'upcoming',
        createdBy: 'demo_hod_01',
        createdByName: 'Prof. Ananya Sen',
        createdAt: new Date().toISOString(),
      },
      'evt_03': {
        id: 'evt_03',
        title: 'Yukti National Tech Fest 2026',
        description: 'Annual National Level Technical Symposium featuring robot wars, paper presentations, competitive coding, hackathons, and keynote lectures by industry pioneers.',
        venue: 'Campus Tech Park & Auditorium',
        date: '2026-11-05T09:30',
        price: 0,
        capacity: 500,
        ticketsSold: 12,
        status: 'ongoing',
        createdBy: 'demo_principal_01',
        createdByName: 'Dr. Arthur Sterling',
        createdAt: new Date().toISOString(),
      },
    },
    tickets: {
      'TCK-SAMPLE1': {
        id: 'TCK-SAMPLE1',
        ticketId: 'TCK-SAMPLE1',
        eventId: 'evt_01',
        eventTitle: 'Dandiya Night 2026',
        eventDate: '2026-11-14T18:30',
        eventVenue: 'College Main Amphitheatre & Grounds',
        userId: 'demo_student_01',
        userName: 'Rahul Sharma',
        userEmail: 'rahul.cs@college.edu',
        userDepartment: 'Computer Science',
        price: 150,
        orderId: 'MOCK_ORDER_01',
        paymentId: 'MOCK_PAY_01',
        status: 'valid',
        createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
      },
    },
    threads: {
      'thr_01': {
        id: 'thr_01',
        title: 'Tips for clearing Google & Amazon campus technical rounds?',
        message: 'Hey seniors! With campus recruitment season around the corner, what topics should we prioritize for DSA and system design? Any specific LeetCode blind-75 recommendations?',
        authorId: 'demo_student_01',
        authorName: 'Rahul Sharma',
        authorRole: 'student',
        authorDepartment: 'Computer Science',
        replyCount: 2,
        createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
      },
      'thr_02': {
        id: 'thr_02',
        title: 'Lost Campus ID Card near Library Lawn',
        message: 'I misplaced my blue lanyard student ID card near the main central library around 3 PM today. If anyone found it, please let me know or deposit at the security desk!',
        authorId: 'demo_student_02',
        authorName: 'Sneha Patel',
        authorRole: 'student',
        authorDepartment: 'IT',
        replyCount: 1,
        createdAt: new Date(Date.now() - 3600000 * 30).toISOString(),
      },
    },
    threadReplies: {
      'thr_01': {
        'rep_01': {
          id: 'rep_01',
          message: 'Focus deeply on Graphs (BFS/DFS), Dynamic Programming, and Heap problems. Make sure you can write clean code on a whiteboard.',
          authorId: 'demo_faculty_01',
          authorName: 'Dr. Rajesh Verma',
          authorRole: 'faculty',
          authorDepartment: 'Computer Science',
          createdAt: new Date(Date.now() - 3600000 * 10).toISOString(),
        },
        'rep_02': {
          id: 'rep_02',
          message: 'Also practice mock behavioral questions using the STAR methodology. Communication is 50% of the interview score!',
          authorId: 'demo_student_02',
          authorName: 'Sneha Patel',
          authorRole: 'student',
          authorDepartment: 'IT',
          createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
        },
      },
      'thr_02': {
        'rep_03': {
          id: 'rep_03',
          message: 'I saw one deposited at the security main gate around 4 PM! Check with guard Bhaskar.',
          authorId: 'demo_student_01',
          authorName: 'Rahul Sharma',
          authorRole: 'student',
          authorDepartment: 'Computer Science',
          createdAt: new Date(Date.now() - 3600000 * 25).toISOString(),
        },
      },
    },
    placementPosts: {
      'plc_01': {
        id: 'plc_01',
        type: 'drive',
        title: 'Google India Campus Hiring 2026 — Software Engineer (L3)',
        company: 'Google',
        role: 'Associate Software Engineer',
        eligibility: 'B.Tech / M.Tech in CS/IT with CGPA >= 8.0, No active backlogs',
        driveDate: '2026-12-02 at 9:00 AM (Online Assessment)',
        applyUrl: 'https://careers.google.com',
        description: 'Google is visiting our campus for recruitment of fresh software engineering talent. The process includes online coding challenge and technical interviews.',
        postedBy: 'demo_principal_01',
        postedByName: 'Dr. Arthur Sterling',
        postedByRole: 'principal',
        department: 'All Departments',
        interestedUsers: [
          {
            userId: 'demo_student_01',
            userName: 'Rahul Sharma',
            userEmail: 'rahul.cs@college.edu',
            userDepartment: 'Computer Science',
            markedAt: new Date().toISOString(),
          },
        ],
        interestedCount: 1,
        createdAt: new Date(Date.now() - 3600000 * 15).toISOString(),
      },
      'plc_02': {
        id: 'plc_02',
        type: 'drive',
        title: 'Amazon Development Centre Recruitment — SDE-1',
        company: 'Amazon',
        role: 'Software Development Engineer 1',
        eligibility: 'All Engineering branches with CGPA >= 7.0',
        driveDate: '2026-11-28 at 10:00 AM',
        applyUrl: 'https://amazon.jobs',
        description: 'Exciting opportunities with Amazon AWS and Retail engineering teams. Candidates must be proficient in Data Structures and Algorithms.',
        postedBy: 'demo_hod_01',
        postedByName: 'Prof. Ananya Sen',
        postedByRole: 'hod',
        department: 'Computer Science',
        interestedUsers: [],
        interestedCount: 0,
        createdAt: new Date(Date.now() - 3600000 * 20).toISOString(),
      },
      'plc_03': {
        id: 'plc_03',
        type: 'preparation',
        title: 'Comprehensive DSA & Technical Interview Master Guide',
        category: 'Data Structures & Algorithms',
        applyUrl: 'https://leetcode.com/explore',
        description: 'Curated handbook containing high-frequency interview questions on Trees, Graphs, and DP with detailed complexity breakdowns.',
        postedBy: 'demo_faculty_01',
        postedByName: 'Dr. Rajesh Verma',
        postedByRole: 'faculty',
        department: 'Computer Science',
        createdAt: new Date(Date.now() - 3600000 * 48).toISOString(),
      },
    },
    notifications: {
      'notif_01': {
        id: 'notif_01',
        title: '📢 End-Semester Examination Schedule Declared',
        message: 'Final exam timetable is published. Verify your exam dates on the college portal.',
        type: 'announcement',
        targetUsers: ['demo_student_01', 'demo_student_02'],
        read: false,
        createdAt: new Date().toISOString(),
      },
    },
    payments: {},
    reports: {},
    invites: {},
    phones: {},
  };

  // Put every demo record inside the demo network
  for (const col of ['users', 'announcements', 'events', 'tickets', 'threads', 'placementPosts', 'notifications']) {
    for (const rec of Object.values(initial[col])) rec.networkId = DEMO_NETWORK_ID;
  }
  for (const [uid, phone] of Object.entries(DEMO_PHONES)) {
    initial.users[uid].phone = phone;
    initial.phones[phone] = { uid };
  }

  saveStorage(initial);
  return initial;
}

// ─────────────────────────────────────────────────────────
// AUTHENTICATION IMPLEMENTATION
// ─────────────────────────────────────────────────────────
export async function appLogin(email, password) {
  if (!isMockMode) {
    return realAuth.signInWithEmailAndPassword(fbAuth, email, password);
  }

  const db = loadStorage();
  const normalizedEmail = email.trim().toLowerCase();
  const user = Object.values(db.users).find(u => u.email.toLowerCase() === normalizedEmail);

  if (!user) {
    const err = new Error('User not found');
    err.code = 'auth/user-not-found';
    throw err;
  }

  if (user.password && user.password !== password) {
    const err = new Error('Wrong password');
    err.code = 'auth/wrong-password';
    throw err;
  }

  // Set mock current session
  localStorage.setItem(AUTH_KEY, JSON.stringify(user));
  notifyListeners();
  return { user: { uid: user.id, email: user.email, displayName: user.name } };
}

export async function appSignup(email, password, name, department) {
  if (!isMockMode) {
    return realAuth.createUserWithEmailAndPassword(fbAuth, email, password);
  }

  const db = loadStorage();
  const normalizedEmail = email.trim().toLowerCase();
  const existing = Object.values(db.users).find(u => u.email.toLowerCase() === normalizedEmail);

  if (existing) {
    const err = new Error('Email already registered');
    err.code = 'auth/email-already-in-use';
    throw err;
  }

  const newId = 'usr_' + Date.now();
  const newUser = {
    id: newId,
    name,
    email: normalizedEmail,
    password,
    department,
    createdAt: new Date().toISOString(),
  };

  db.users[newId] = newUser;
  saveStorage(db);

  localStorage.setItem(AUTH_KEY, JSON.stringify(newUser));
  notifyListeners();
  return { user: { uid: newId, email: normalizedEmail, displayName: name } };
}

// Removes the account that is currently signed in. Used to roll back a
// signup whose profile could not be written (e.g. phone number already taken).
export async function appDeleteCurrentUser() {
  if (!isMockMode) {
    if (fbAuth.currentUser) await realAuth.deleteUser(fbAuth.currentUser);
    return;
  }
  const raw = localStorage.getItem(AUTH_KEY);
  if (!raw) return;
  const { id } = JSON.parse(raw);
  const db = loadStorage();
  delete db.users[id];
  localStorage.removeItem(AUTH_KEY);
  saveStorage(db);
}

export async function appLogout() {
  if (!isMockMode) {
    return realAuth.signOut(fbAuth);
  }
  localStorage.removeItem(AUTH_KEY);
  notifyListeners();
}

export function appOnAuthStateChanged(callback) {
  if (!isMockMode) {
    return realAuth.onAuthStateChanged(fbAuth, callback);
  }

  function check() {
    try {
      const raw = localStorage.getItem(AUTH_KEY);
      if (raw) {
        const u = JSON.parse(raw);
        callback({ uid: u.id, email: u.email, displayName: u.name });
      } else {
        callback(null);
      }
    } catch {
      callback(null);
    }
  }

  check();
  LISTENERS.add(check);
  return () => LISTENERS.delete(check);
}

// ─────────────────────────────────────────────────────────
// FIRESTORE COMPATIBILITY ADAPTER
// ─────────────────────────────────────────────────────────

// Universal collection/doc references
export function appCollection(db, ...pathSegments) {
  if (!isMockMode) {
    return realFirestore.collection(db, ...pathSegments);
  }
  return { type: 'collection', path: pathSegments };
}

export function appDoc(db, ...pathSegments) {
  if (!isMockMode) {
    return realFirestore.doc(db, ...pathSegments);
  }
  return { type: 'doc', path: pathSegments };
}

export function appQuery(target, ...constraints) {
  if (!isMockMode) {
    return realFirestore.query(target, ...constraints);
  }
  return { type: 'query', target, constraints };
}

export function appWhere(field, op, val) {
  if (!isMockMode) {
    return realFirestore.where(field, op, val);
  }
  return { type: 'where', field, op, val };
}

export function appOrderBy(field, dir = 'asc') {
  if (!isMockMode) {
    return realFirestore.orderBy(field, dir);
  }
  return { type: 'orderBy', field, dir };
}

export function appLimit(n) {
  if (!isMockMode) {
    return realFirestore.limit(n);
  }
  return { type: 'limit', n };
}

// Document Snapshots & Reading
export async function appGetDoc(docRef) {
  if (!isMockMode) {
    return realFirestore.getDoc(docRef);
  }

  const db = loadStorage();
  const segments = docRef.path;

  let val = null;
  if (segments.length === 2) {
    const [col, id] = segments;
    val = db[col]?.[id] || null;
  } else if (segments.length === 4) {
    // Subcollection: threads/threadId/replies/replyId
    const [col, id, subCol, subId] = segments;
    if (col === 'threads' && subCol === 'replies') {
      val = db.threadReplies?.[id]?.[subId] || null;
    }
  }

  return {
    id: segments[segments.length - 1],
    exists: () => !!val,
    data: () => val ? { ...val } : undefined,
  };
}

export async function appGetDocs(queryOrCol) {
  if (!isMockMode) {
    return realFirestore.getDocs(queryOrCol);
  }

  const db = loadStorage();
  const docs = resolveMockCollection(db, queryOrCol);

  return {
    empty: docs.length === 0,
    size: docs.length,
    docs: docs.map(d => ({
      id: d.id,
      exists: () => true,
      data: () => ({ ...d }),
    })),
  };
}

export function appOnSnapshot(target, callback, errCallback) {
  if (!isMockMode) {
    return realFirestore.onSnapshot(target, callback, errCallback);
  }

  function emit() {
    try {
      const db = loadStorage();
      const docs = resolveMockCollection(db, target);
      callback({
        empty: docs.length === 0,
        size: docs.length,
        docs: docs.map(d => ({
          id: d.id,
          exists: () => true,
          data: () => ({ ...d }),
        })),
      });
    } catch (e) {
      if (errCallback) errCallback(e);
    }
  }

  emit();
  LISTENERS.add(emit);
  return () => LISTENERS.delete(emit);
}

// Writing documents
export async function appAddDoc(colRef, data) {
  if (!isMockMode) {
    return realFirestore.addDoc(colRef, data);
  }

  const db = loadStorage();
  const segments = colRef.path;
  const newId = 'doc_' + Math.random().toString(36).substring(2, 9);

  const cleanData = {
    ...data,
    id: newId,
    createdAt: data.createdAt ? new Date().toISOString() : new Date().toISOString(),
  };

  if (segments.length === 1) {
    const col = segments[0];
    if (!db[col]) db[col] = {};
    db[col][newId] = cleanData;
  } else if (segments.length === 3) {
    const [col, id, subCol] = segments;
    if (col === 'threads' && subCol === 'replies') {
      if (!db.threadReplies) db.threadReplies = {};
      if (!db.threadReplies[id]) db.threadReplies[id] = {};
      db.threadReplies[id][newId] = cleanData;
    }
  }

  saveStorage(db);
  return { id: newId };
}

export async function appSetDoc(docRef, data, options = {}) {
  if (!isMockMode) {
    return realFirestore.setDoc(docRef, data, options);
  }

  const db = loadStorage();
  const segments = docRef.path;
  const id = segments[segments.length - 1];

  if (segments.length === 2) {
    const col = segments[0];
    if (!db[col]) db[col] = {};
    if (options.merge && db[col][id]) {
      db[col][id] = { ...db[col][id], ...data };
    } else {
      db[col][id] = { id, ...data };
    }
  }

  saveStorage(db);
}

export async function appUpdateDoc(docRef, updates) {
  if (!isMockMode) {
    return realFirestore.updateDoc(docRef, updates);
  }

  const db = loadStorage();
  const segments = docRef.path;
  const id = segments[segments.length - 1];

  let target = null;
  if (segments.length === 2) {
    const col = segments[0];
    if (db[col] && db[col][id]) {
      target = db[col][id];
    }
  } else if (segments.length === 4) {
    const [col, threadId, subCol, replyId] = segments;
    if (col === 'threads' && subCol === 'replies' && db.threadReplies?.[threadId]?.[replyId]) {
      target = db.threadReplies[threadId][replyId];
    }
  }

  if (target) {
    for (const [key, val] of Object.entries(updates)) {
      if (val && val._type === 'increment') {
        target[key] = (Number(target[key]) || 0) + val.val;
      } else if (val && val._type === 'arrayUnion') {
        if (!Array.isArray(target[key])) target[key] = [];
        target[key].push(val.val);
      } else if (val && val._type === 'arrayRemove') {
        if (Array.isArray(target[key])) {
          target[key] = target[key].filter(item => JSON.stringify(item) !== JSON.stringify(val.val));
        }
      } else {
        target[key] = val;
      }
    }
    saveStorage(db);
  }
}

export async function appDeleteDoc(docRef) {
  if (!isMockMode) {
    return realFirestore.deleteDoc(docRef);
  }

  const db = loadStorage();
  const segments = docRef.path;
  const id = segments[segments.length - 1];

  if (segments.length === 2) {
    const col = segments[0];
    if (db[col] && db[col][id]) {
      delete db[col][id];
    }
  } else if (segments.length === 4) {
    const [col, threadId, subCol, replyId] = segments;
    if (col === 'threads' && subCol === 'replies' && db.threadReplies?.[threadId]) {
      delete db.threadReplies[threadId][replyId];
    }
  }

  saveStorage(db);
}

// Atomic Transactions
export async function appRunTransaction(fbDb, updateFunction) {
  if (!isMockMode) {
    return realFirestore.runTransaction(fbDb, updateFunction);
  }

  // Atomic execution against mock storage
  const transaction = {
    get: async (docRef) => appGetDoc(docRef),
    set: (docRef, data, options) => appSetDoc(docRef, data, options),
    update: (docRef, data) => appUpdateDoc(docRef, data),
    delete: (docRef) => appDeleteDoc(docRef),
  };

  return updateFunction(transaction);
}

// Special Field Values
export function appServerTimestamp() {
  if (!isMockMode) return realFirestore.serverTimestamp();
  return new Date().toISOString();
}

export function appIncrement(n) {
  if (!isMockMode) return realFirestore.increment(n);
  return { _type: 'increment', val: n };
}

export function appArrayUnion(item) {
  if (!isMockMode) return realFirestore.arrayUnion(item);
  return { _type: 'arrayUnion', val: item };
}

export function appArrayRemove(item) {
  if (!isMockMode) return realFirestore.arrayRemove(item);
  return { _type: 'arrayRemove', val: item };
}

// Helper: Query resolution over mock database
function resolveMockCollection(db, target) {
  let path = [];
  let constraints = [];

  if (target.type === 'query') {
    path = target.target.path;
    constraints = target.constraints || [];
  } else if (target.type === 'collection') {
    path = target.path;
  }

  let list = [];
  if (path.length === 1) {
    const col = path[0];
    list = Object.values(db[col] || {});
  } else if (path.length === 3) {
    const [col, threadId, subCol] = path;
    if (col === 'threads' && subCol === 'replies') {
      list = Object.values(db.threadReplies?.[threadId] || {});
    }
  }

  // Apply constraints
  for (const c of constraints) {
    if (c.type === 'where') {
      if (c.op === '==') {
        list = list.filter(item => item[c.field] === c.val);
      } else if (c.op === 'array-contains') {
        list = list.filter(item => Array.isArray(item[c.field]) && item[c.field].includes(c.val));
      } else if (c.op === 'in') {
        list = list.filter(item => Array.isArray(c.val) && c.val.includes(item[c.field]));
      }
    } else if (c.type === 'orderBy') {
      list = [...list].sort((a, b) => {
        const valA = a[c.field] || '';
        const valB = b[c.field] || '';
        if (c.dir === 'desc') return valB > valA ? 1 : -1;
        return valA > valB ? 1 : -1;
      });
    } else if (c.type === 'limit') {
      list = list.slice(0, c.n);
    }
  }

  return list;
}
