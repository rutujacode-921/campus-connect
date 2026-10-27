# 🎓 Campus Connect — Full Technical Architecture & Interview Study Guide
> **Format:** Technical Documentation & Interview Preparation Notes  
> **Target Audience:** College Viva Examiners, Full-Stack Technical Interviewers, Project Review Committees  
> **Status:** Production-Ready Reference Manual  

---

## 📑 Table of Contents
1. [Project Overview & Problem Statement](#1-project-overview--problem-statement)
2. [High-Level Architecture & Tech Stack Rationale](#2-high-level-architecture--tech-stack-rationale)
3. [Role-Based Access Control (RBAC) & Permission Matrix](#3-role-based-access-control-rbac--permission-matrix)
4. [Firestore Database Schema & Data Models](#4-firestore-database-schema--data-models)
5. [Firestore Security Rules Architecture](#5-firestore-security-rules-architecture)
6. [Payment Gateway Integration & Security (Razorpay)](#6-payment-gateway-integration--security-razorpay)
7. [Concurrency Control: Preventing Ticket Overselling](#7-concurrency-control-preventing-ticket-overselling)
8. [QR Code Ticketing & Gate Validation Flow](#8-qr-code-ticketing--gate-validation-flow)
9. [Progressive Web App (PWA) Architecture](#9-progressive-web-app-pwa-architecture)
10. [Real-Time Discussion Forum Architecture](#10-real-time-discussion-forum-architecture)
11. [Top 25 Technical Interview Questions & Answers](#11-top-25-technical-interview-questions--answers)

---

## 1. Project Overview & Problem Statement

### The Problem
In modern colleges and universities, communication is heavily fragmented across uncontrolled WhatsApp groups, informal Telegram channels, and physical notice boards. This causes:
- **Information Loss & Misinformation:** Official exam dates or hall ticket notices get buried under informal chatter.
- **Unregulated Ticketing:** College fest passes (e.g., Dandiya Night, DJ Night, Tech Fests) are distributed physically or via manual UPI transfers with screenshots prone to forgery.
- **Gate Inefficiency:** Manual paper attendee sheets cause long entry queues and duplicate entries.
- **Disconnected Placement Process:** Students miss placement notices, and placement cells struggle to gather verified candidate rosters.

### The Solution: Campus Connect
**Campus Connect** is a mobile-first Progressive Web App (PWA) engineered to serve as the unified digital hub for an entire educational institution. It provides:
1. **Targeted Announcements:** Official notices with department filtering and pinned important alerts.
2. **Event Management & QR Ticketing:** Real-time ticketing with Razorpay test payments, capacity tracking via database transactions, and gate check-in via camera QR scanners.
3. **Community Discussions:** Real-time peer-to-peer forum with reply threads and moderation tools.
4. **Placement Hub:** Centralized recruitment drives, preparation materials, and student interest tracking.

---

## 2. High-Level Architecture & Tech Stack Rationale

```
  ┌─────────────────────────────────────────────────────────────┐
  │                 Client Tier (React 19 + Vite)               │
  │  - Tailwind CSS v4 for Mobile-First Responsive Design       │
  │  - Service Worker + Web App Manifest (PWA)                  │
  │  - QR Code Generator (qrcode.react) & Scanner (html5-qrcode)│
  └──────────────┬──────────────────────────────┬───────────────┘
                 │ (Auth, Real-time Sync, CRUD) │ (Order Creation & Verify)
                 ▼                              ▼
  ┌─────────────────────────────┐  ┌────────────────────────────┐
  │      Firebase Services      │  │     Backend Server Tier    │
  │  - Firebase Auth            │  │  - Node.js + Express       │
  │  - Cloud Firestore          │  │  - Razorpay SDK (Test Mode)│
  │  - Security Rules (RBAC)    │  │  - Crypto HMAC SHA256      │
  │  - Cloud Messaging (FCM)    │  │  - CORS / Environment Config│
  └─────────────────────────────┘  └─────────────┬──────────────┘
                                                 │
                                                 ▼
                                   ┌────────────────────────────┐
                                   │   Razorpay Payment Gateway │
                                   │   (Order ID & Signature)   │
                                   └────────────────────────────┘
```

### Why This Stack Was Chosen:
| Component | Technology | Technical Justification |
| :--- | :--- | :--- |
| **Frontend Framework** | React 19 (Vite) | Lightning-fast Hot Module Replacement (HMR), declarative UI, optimized bundle sizes via modern ES modules. |
| **Styling Engine** | Tailwind CSS v4 | Zero-runtime CSS generator, mobile-first utility classes, design consistency, rapid responsive development. |
| **PWA Layer** | Service Worker + Manifest | Allows college students on mobile browsers to install the app on Android/iOS home screens without app store friction. |
| **Database** | Firebase Firestore | NoSQL document-store with native real-time subscriptions (`onSnapshot`), subcollections, and atomic transaction primitives (`runTransaction`). |
| **Backend Gateway** | Node.js + Express | Isolated server for secret key isolation. Razorpay API secrets are never exposed on client devices. |
| **Payment Flow** | Razorpay Test Mode | Industry standard in India for UPI, Debit Cards, NetBanking with HMAC-SHA256 signature verification. |

---

## 3. Role-Based Access Control (RBAC) & Permission Matrix

The application establishes a strict 4-tier hierarchy:
1. **Principal:** Institutional executive administrator.
2. **HOD (Head of Department):** Departmental administrator.
3. **Faculty:** Academic & gate verification staff.
4. **Student:** Standard user / consumer.

### Permission Truth Table:
| Action | Principal | HOD | Faculty | Student |
| :--- | :---: | :---: | :---: | :---: |
| **Post Announcements to "All Departments"** | ✅ | ❌ | ❌ | ❌ |
| **Post Announcements to Own Department** | ✅ | ✅ | ✅ | ❌ |
| **Pin Announcements as "Important"** | ✅ | ✅ | ✅ | ❌ |
| **Create & Edit Event Details** | ✅ | ✅ | ✅ | ❌ |
| **Start / Stop Events (Live Status)** | ✅ | ✅ | ❌ | ❌ |
| **Register & Purchase Event Passes** | ✅ | ✅ | ✅ | ✅ |
| **Scan QR Tickets at Entrance Gate** | ✅ | ✅ | ✅ | ❌ |
| **View Sales Dashboard & Export CSV** | ✅ | ✅ | ❌ | ❌ |
| **Create Discussion Threads & Replies** | ✅ | ✅ | ✅ | ✅ |
| **Delete Own Discussion Posts** | ✅ | ✅ | ✅ | ✅ |
| **Delete Any User's Discussion Post** | ✅ | ✅ | ✅ | ❌ |
| **Review Reported Posts (Moderation Queue)**| ✅ | ✅ | ✅ | ❌ |
| **Publish Campus Drives & Training Notices**| ✅ | ✅ | ✅ | ❌ |
| **Mark "Interested" on Campus Drives** | ❌ | ❌ | ❌ | ✅ |
| **View Roster of Interested Students** | ✅ | ✅ | ✅ | ❌ |
| **Manage / Promote User Roles** | ✅ | ❌ | ❌ | ❌ |

---

## 4. Firestore Database Schema & Data Models

### 1. `users` Collection
- **Document ID:** Firebase Auth `uid`
- **Fields:**
  - `name`: string
  - `email`: string
  - `role`: string (`'student'` | `'faculty'` | `'hod'` | `'principal'`)
  - `department`: string (`'Computer Science'` | `'IT'` | `'Mechanical'` | `'Electronics'` | `'Civil'` | `'All Departments'`)
  - `createdAt`: timestamp

### 2. `announcements` Collection
- **Fields:**
  - `title`: string
  - `message`: string
  - `target`: string (`'All Departments'` or specific department)
  - `important`: boolean (pins to top)
  - `postedBy`: string (User UID)
  - `postedByName`: string
  - `postedByRole`: string
  - `department`: string
  - `createdAt`: timestamp

### 3. `events` Collection
- **Fields:**
  - `title`: string
  - `description`: string
  - `venue`: string
  - `date`: ISO string / timestamp
  - `price`: number (0 for Free, >0 for Paid)
  - `capacity`: number
  - `ticketsSold`: number
  - `status`: string (`'upcoming'` | `'ongoing'` | `'ended'`)
  - `createdBy`: string (User UID)
  - `createdByName`: string
  - `createdAt`: timestamp
  - `updatedAt`: timestamp

### 4. `tickets` Collection
- **Document ID:** Unique ticket code (e.g., `TCK-XXXXXX`)
- **Fields:**
  - `ticketId`: string (matches document ID)
  - `eventId`: string (foreign key to `events`)
  - `eventTitle`: string
  - `eventDate`: string
  - `eventVenue`: string
  - `userId`: string (foreign key to `users`)
  - `userName`: string
  - `userEmail`: string
  - `userDepartment`: string
  - `price`: number
  - `orderId`: string | null
  - `paymentId`: string | null
  - `status`: string (`'valid'` | `'used'`)
  - `checkedInAt`: timestamp | null
  - `checkedInBy`: string | null
  - `checkedInByName`: string | null
  - `createdAt`: timestamp

### 5. `payments` Collection
- **Fields:**
  - `orderId`: string
  - `paymentId`: string
  - `eventId`: string
  - `userId`: string
  - `amount`: number
  - `quantity`: number
  - `status`: string (`'success'`)
  - `createdAt`: timestamp

### 6. `threads` Collection & Subcollection `replies`
- **Fields:**
  - `title`: string
  - `message`: string
  - `authorId`: string
  - `authorName`: string
  - `authorRole`: string
  - `authorDepartment`: string
  - `replyCount`: number
  - `createdAt`: timestamp
  - **Subcollection `replies`:**
    - `message`: string
    - `authorId`: string
    - `authorName`: string
    - `authorRole`: string
    - `authorDepartment`: string
    - `createdAt`: timestamp

### 7. `placementPosts` Collection
- **Fields:**
  - `type`: string (`'drive'` | `'preparation'` | `'training'`)
  - `title`: string
  - `company`: string (for drives)
  - `role`: string (for drives)
  - `eligibility`: string
  - `driveDate`: string
  - `applyUrl`: string
  - `category`: string (for preparation)
  - `speaker`: string (for training)
  - `description`: string
  - `postedBy`: string
  - `postedByName`: string
  - `postedByRole`: string
  - `interestedUsers`: array of `{ userId, userName, userEmail, userDepartment, markedAt }`
  - `interestedCount`: number
  - `createdAt`: timestamp

---

## 5. Firestore Security Rules Architecture

Enforcing permissions only in the frontend is a security anti-pattern (users can bypass UI using direct API calls or the Firebase JavaScript SDK console). Therefore, Firestore rules mirror every UI constraint:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function isSignedIn() { return request.auth != null; }
    function getUserData() { return get(/databases/$(database)/documents/users/$(request.auth.uid)).data; }
    function isPrincipal() { return isSignedIn() && getUserData().role == 'principal'; }
    function isHOD() { return isSignedIn() && getUserData().role == 'hod'; }
    function isFaculty() { return isSignedIn() && getUserData().role == 'faculty'; }
    function isStaff() { return isFaculty() || isHOD() || isPrincipal(); }

    // Signup constraint: role must default to student
    match /users/{userId} {
      allow read: if isSignedIn();
      allow create: if isSignedIn() && request.auth.uid == userId && request.resource.data.role == 'student';
      allow update: if isPrincipal() || (request.auth.uid == userId && request.resource.data.role == resource.data.role);
    }

    // Announcements: students CANNOT post
    match /announcements/{annId} {
      allow read: if isSignedIn();
      allow create: if isStaff() && (isPrincipal() || request.resource.data.target == getUserData().department);
    }

    // Events: Only HOD & Principal can alter status to start/stop
    match /events/{eventId} {
      allow read: if isSignedIn();
      allow create: if isStaff();
      allow update: if isStaff() && (
        request.resource.data.diff(resource.data).affectedKeys().hasOnly(['status']) ? (isHOD() || isPrincipal()) : true
      );
    }

    // Tickets: Only staff can mark ticket as 'used'
    match /tickets/{ticketId} {
      allow read: if isSignedIn() && (request.auth.uid == resource.data.userId || isStaff());
      allow update: if isStaff() && request.resource.data.diff(resource.data).affectedKeys().hasAny(['status', 'checkedInAt', 'checkedInBy', 'checkedInByName']);
    }
  }
}
```

---

## 6. Payment Gateway Integration & Security (Razorpay)

### The 3-Step Secure Payment Architecture:
```
[Client] ── (1) POST /api/create-order { amount, eventId, userId } ──> [Express Server]
                                                                              │
                                                                   Creates Order via
                                                                   Razorpay Secret Key
                                                                              │
[Client] <── (2) Return { orderId, amount, currency } ────────────────────────┘
    │
Opens Razorpay Modal Checkout
Student completes UPI / Card test payment
    │
[Client] ── (3) POST /api/verify-payment { order_id, payment_id, signature } ──> [Express Server]
                                                                                        │
                                                                           Verifies HMAC SHA256:
                                                                           hash(order_id + '|' + payment_id)
                                                                                        │
[Client] <── Returns { verified: true } ────────────────────────────────────────────────┘
    │
Only upon verification: Client executes Firestore Transaction to issue tickets.
```

### Signature Verification Algorithm:
```javascript
const crypto = require('crypto');
const body = razorpay_order_id + '|' + razorpay_payment_id;
const expectedSignature = crypto
  .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
  .update(body.toString())
  .digest('hex');

const isValid = expectedSignature === razorpay_signature;
```

---

## 7. Concurrency Control: Preventing Ticket Overselling

### The Concurrency Problem
If an event has 2 seats remaining, and 2 students simultaneously click "Buy 2 Tickets", standard asynchronous code could allow both to purchase, resulting in 4 tickets sold for 2 seats (race condition).

### The Solution: Firestore `runTransaction`
Campus Connect uses an **atomic database transaction**:
```javascript
await runTransaction(db, async (transaction) => {
  const eventRef = doc(db, 'events', eventId);
  const eventSnap = await transaction.get(eventRef);
  const currentEvent = eventSnap.data();

  // 1. Read phase inside transaction lock
  const currentSold = currentEvent.ticketsSold || 0;
  if (currentSold + quantity > currentEvent.capacity) {
    throw new Error('Not enough seats available'); // Aborts transaction
  }

  // 2. Atomic write phase
  transaction.update(eventRef, {
    ticketsSold: currentSold + quantity
  });

  // 3. Create unique ticket documents
  for (let i = 0; i < quantity; i++) {
    const ticketRef = doc(db, 'tickets', generateId());
    transaction.set(ticketRef, { ...ticketData });
  }
});
```
*How it works under the hood:* Firestore uses **Optimistic Concurrency Control (OCC)**. If another client writes to the event document during this operation, Firestore automatically retries the transaction from the read phase.

---

## 8. QR Code Ticketing & Gate Validation Flow

1. **Ticket Generation:**  
   When a ticket is created, it receives a cryptographic random ID (`TCK-XXXXXX`).  
   The frontend renders an SVG QR code using `qrcode.react` encoding a JSON payload:
   ```json
   {
     "ticketId": "TCK-8F2A19",
     "eventId": "evt_dandiya_01",
     "userId": "usr_rahul_01"
   }
   ```
2. **Gate Check-In:**  
   Faculty or gate staff open the `/gate-checkin` screen.  
   The screen activates `html5-qrcode` to access the phone/laptop webcam.  
   When decoded, the ticket is fetched from Firestore:
   - **Status == 'valid':** Ticket is updated to `status: 'used'`, timestamped with `checkedInAt`, and a **bold green "ENTRY ALLOWED"** screen appears.
   - **Status == 'used':** The gate screen shows **bold red "ALREADY USED"** with previous check-in time to prevent pass-sharing.
   - **Not Found:** Shows **bold red "INVALID TICKET"**.
   - **Manual Fallback:** If camera scanning fails, staff can type the Ticket ID directly.

---

## 9. Progressive Web App (PWA) Architecture

Campus Connect complies with PWA standards:
1. **Web App Manifest (`manifest.json`):**  
   Configures `display: "standalone"`, app icons, theme color (`#4F46E5`), and orientation. Enables "Add to Home Screen" on Android and iOS.
2. **Service Worker (`sw.js`):**  
   - Implements a **Network-First caching strategy** for dynamic pages and API calls.
   - Caches static shell assets (`/index.html`, CSS, icons) during the `install` event.
   - Enables offline fallback when student cellular connectivity is lost inside college auditoriums.

---

## 10. Real-Time Discussion Forum Architecture

Rather than traditional HTTP polling (which wastes battery and server bandwidth) or custom WebSocket socket servers, Campus Connect uses Firestore's native binary WebChannel stream:
- `onSnapshot(query(collection(db, 'threads'), orderBy('createdAt', 'desc')))`: Listens to new threads in real time.
- `onSnapshot(query(collection(db, 'threads', activeId, 'replies')))`: Subscribes specifically to the active thread's replies.
- **Reporting & Moderation:** Reported posts write to the `/reports` collection. Staff view this in the `/discussion` moderation queue to dismiss or delete offending content.

---

## 11. Top 25 Technical Interview Questions & Answers

### Q1: Why did you choose Firestore over a traditional SQL database like PostgreSQL?
> **Answer:** College campus applications have two dominant requirements: mobile real-time updates and intermittent mobile connectivity. Firestore provides out-of-the-box real-time listeners (`onSnapshot`) via WebChannels, offline persistence, and seamless subcollections for forum replies without maintaining our own WebSocket server infrastructure.

### Q2: How does the application prevent ticket overselling when 500 students book simultaneously?
> **Answer:** We execute the purchase inside a Firestore `runTransaction`. In Firestore, transactions use Optimistic Concurrency Control. The transaction reads the current `ticketsSold` count, verifies that `ticketsSold + requestedQuantity <= capacity`, and updates the counter. If another transaction commits a change to the document between our read and write, Firestore rejects our attempt and automatically re-executes the transaction with updated data, preventing race conditions.

### Q3: Why is the Razorpay Secret Key stored on a Node.js backend rather than the React frontend?
> **Answer:** The frontend is client-side code running in the user's browser. Any environment variable bundled by Vite (e.g., `VITE_*`) can be inspected by inspecting network traffic or reading the JavaScript bundle. Exposing the Razorpay Secret Key would allow malicious users to issue unauthorized refunds or manipulate charges. Therefore, the secret key stays on the Node.js/Express server.

### Q4: How is a Razorpay payment verified to prevent forged payments?
> **Answer:** Upon completing payment on the client, Razorpay returns `razorpay_order_id`, `razorpay_payment_id`, and `razorpay_signature`. The frontend sends these three values to our Express server (`/api/verify-payment`). The server computes an HMAC SHA-256 digest of `${razorpay_order_id}|${razorpay_payment_id}` using our secret key. Only if our computed digest strictly matches `razorpay_signature` do we acknowledge the payment as genuine.

### Q5: How do you handle gate check-in if a student's phone has no internet at the entrance?
> **Answer:** The gate check-in device (the faculty/staff member's device) is the one that requires internet access to query and update Firestore. The student only needs to present their QR code on their screen (which is cached offline via our PWA Service Worker in `MyTicketsPage`).

### Q6: How does the QR code scanner prevent students from sharing screenshots of one ticket?
> **Answer:** When the gate staff scans a QR code, the system immediately queries the ticket status in Firestore. If `status === 'valid'`, the system writes `status = 'used'` with a timestamp. When a second student attempts to scan the same screenshot, the database returns `status: 'used'`, instantly triggering the red "ALREADY USED" denial alert.

### Q7: What is the maximum ticket limit per student, and where is it enforced?
> **Answer:** The limit is 4 tickets per user per event. It is enforced in three layers:
> 1. In the UI dropdown (max option bounded by `Math.min(4 - existingTickets, seatsLeft)`).
> 2. In the checkout handler function before making API requests.
> 3. Inside the Firestore transaction validation logic.

### Q8: What happens if Razorpay API keys are not supplied during development or evaluation?
> **Answer:** The application detects the absence of keys and gracefully falls back to a **Mock Payment Mode**. The backend returns a mock order, and the frontend displays a clear "Mock Payment" option that simulates successful verification and generates valid QR passes so evaluators can test the full end-to-end lifecycle without needing test cards.

### Q9: What is the difference between HOD and Faculty permissions for Events?
> **Answer:** Both HOD and Faculty can create and edit event metadata (title, venue, date, price, capacity). However, only HOD and Principal have authority to Start or Stop an event (`status: 'ongoing'` or `'ended'`). This is enforced both in the UI and in Firestore security rules (`affectedKeys().hasOnly(['status'])`).

### Q10: How are push notifications simulated when an announcement or drive is posted?
> **Answer:** When a staff member posts an announcement targeting a department or "All Departments", the client queries the corresponding user IDs and creates a document in the `notifications` collection containing the `targetUsers` array. Target users receive an instant in-app notification badge and can view all notifications in their notification tray.

### Q11: Explain the PWA Service Worker caching strategy used in this project.
> **Answer:** We implemented a **Network-First** strategy with cache fallback. The service worker attempts to fetch fresh data from the network first. If the network is unavailable (offline), it falls back to the local CacheStorage. Static assets (HTML, favicon, manifest) are precached during the Service Worker `install` phase.

### Q12: Why did you use Firestore subcollections for thread replies instead of an array inside the thread document?
> **Answer:** Firestore documents have a strict 1 MB size limit. In a lively college forum, a popular thread could accumulate hundreds of replies. Storing replies as an array in the thread document risks hitting the 1 MB ceiling and requires reading the entire array on every thread preview. A subcollection (`threads/{threadId}/replies`) scales indefinitely and allows independent querying and pagination.

### Q13: How does the app ensure students cannot assign themselves Faculty or Principal roles?
> **Answer:** 
> 1. On signup, the `role` attribute is hardcoded to `'student'`.
> 2. Firestore security rules strictly require `request.resource.data.role == 'student'` for new user document creation.
> 3. Only users with the `principal` role have permission to execute `update` on the `role` field.

### Q14: How does the Announcements filter work for students vs staff?
> **Answer:** Students by default see announcements targeted to `"All Departments"` plus their own registered department. They can also tap department chips (e.g. Mechanical, Electronics) to browse other departments. Staff can post announcements restricted to their own department, while the Principal can target any department or the entire college.

### Q15: How is CSV export implemented on the Admin Sales Dashboard?
> **Answer:** We integrate `papaparse` to serialize the filtered array of attendee records into RFC 4180 compliant CSV strings. We create a dynamic `Blob` with MIME type `text/csv`, create an ephemeral object URL (`URL.createObjectURL`), and trigger a programmatically clicked download link.

### Q16: How do you format currency and timestamps across the application?
> **Answer:** We created modular helper functions in `src/utils/helpers.js`:
> - Currency: `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`.
> - Relative dates: `date-fns` `formatDistanceToNow` (e.g., "5 minutes ago").
> - Exact schedules: `date-fns` `format` (e.g., "Nov 14, 2026 • 6:30 PM").

### Q17: What security headers and CORS configurations are applied on the Express server?
> **Answer:** The Express server uses the `cors` package configured to allow requests originating from `http://localhost:5173` (or the configured `CLIENT_URL`). JSON payloads are parsed using `express.json()`, and invalid order or verification payloads return structured HTTP 400/500 error responses.

### Q18: What is Tailwind CSS v4, and what changed from v3?
> **Answer:** Tailwind CSS v4 features an entirely new high-performance engine written in Rust, using `@import "tailwindcss";` instead of the legacy `tailwind.config.js`. It parses modern CSS themes directly with native CSS variables and provides instantaneous builds.

### Q19: How is the discussion forum protected against abusive or spam content?
> **Answer:** Every post has a "Report" button allowing students and staff to submit reports with a description of the violation. These write to the `reports` collection. Faculty, HOD, and Principal have access to a dedicated **Moderation Queue** where they can review reported items and delete violating content or dismiss false reports.

### Q20: How does the Placement Hub handle student applications?
> **Answer:** Campus recruitment drives feature a 1-click "Mark Interested" toggle. This performs an atomic `arrayUnion` on the drive's `interestedUsers` field, recording student name, email, department, and timestamp. Placement coordinators can open the "Interested Students Roster" to view and export the registered applicants.

### Q21: What is the purpose of the Calendar view in the Events section?
> **Answer:** The calendar view groups events by date across the selected month using `date-fns` interval helpers. Students can visually see which days have campus activities and tap any date chip to jump directly into the event registration screen.

### Q22: What happens if a user navigates to an invalid URL or non-existent event?
> **Answer:** 
> 1. React Router includes a wildcard `<Route path="*" element={<Navigate to="/" replace />} />` that redirects invalid URLs to the home screen.
> 2. `EventDetailPage` checks `eventDoc.exists()`. If false, it displays an empty state card with a "Return to Events" action button.

### Q23: How does the application handle mobile responsive design?
> **Answer:** The application is built **mobile-first**:
> - Fixed bottom navigation bar with 5 primary tabs (Home, Announcements, Events, Discussion, Placements).
> - Touch-friendly hit targets (minimum 44x44px).
> - Responsive grid layouts collapsing to single columns at `< 640px`.
> - Safe area padding (`env(safe-area-inset-bottom)`) for modern bezel-less smartphone screens.

### Q24: What demo accounts are provided for testing, and how are they created?
> **Answer:** 
> - Principal: `principal@college.edu`
> - HOD: `hod.cs@college.edu`
> - Faculty: `faculty.cs@college.edu`
> - Students: `rahul.cs@college.edu` and `sneha.it@college.edu`
> They can be seeded with a single click using the "Seed Demo Data" button on the home dashboard or by running `node server/seed.js`.

### Q25: How would you scale Campus Connect to 50,000 students across multiple campuses?
> **Answer:**
> 1. **Database:** Add campus-level partitioning in Firestore paths (`/campuses/{campusId}/announcements`) and configure composite indexes for multi-field queries.
> 2. **Caching:** Deploy a CDN (e.g., Cloudflare) in front of the static Vite frontend.
> 3. **Search:** Integrate Algolia or Typesense for full-text search across announcements and forum discussions.
> 4. **Push Notifications:** Connect Firebase Cloud Messaging (FCM) topics (e.g., `topic_cs_dept`) so notifications trigger background push alerts even when the browser is closed.

