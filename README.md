# 🎓 Campus Connect — Official Mobile-First College Hub

> A modern, installable Progressive Web App (PWA) designed to replace scattered WhatsApp groups and bulletin boards with a unified digital campus portal.

---

## 🌟 Key Features

1. **📢 Targeted Announcements:**
   - Filter by *All Departments* or specific engineering departments.
   - Pinned *Important Notices* with role badges.
   - Simulated push notifications for targeted student cohorts.

2. **🎟️ Campus Events & QR Ticketing:**
   - Upcoming, Ongoing, and Ended events (Dandiya Night, DJ Night, Yukti Tech Fest).
   - Real-time capacity tracking with Firestore atomic transactions to prevent overselling.
   - Dual view: Responsive Card List and Interactive Calendar View.
   - Maximum 4 tickets per student account.
   - Razorpay Test Mode checkout with instant Mock Payment fallback for 1-click demos.

3. **📱 Gate Check-In & Camera QR Scanner:**
   - Restricted to Faculty, HOD, and Principal.
   - In-browser camera scanning via `html5-qrcode` + manual Ticket ID fallback.
   - Real-time validation with bold visual indicators: **Green "ENTRY ALLOWED"** vs **Red "ALREADY USED / INVALID"**.

4. **📊 Admin Sales & Attendance Dashboard:**
   - Real-time revenue metrics, total tickets sold, turnout rate %, and per-event breakdown.
   - 1-click CSV export of attendee rosters using `papaparse`.

5. **💬 Real-Time General Discussion Forum:**
   - Peer-to-peer discussions with Firestore real-time `onSnapshot` subscriptions.
   - Subcollection reply threads, author role badges, and relative timestamps.
   - Delete permissions: users can delete their own posts; staff can delete any post.
   - Community reporting system with a dedicated **Faculty Moderation Queue**.

6. **💼 Placement & Training Hub:**
   - Dedicated tabs for **Campus Drives**, **Preparation Resources**, and **Training Sessions**.
   - 1-click "Mark Interested" toggle for students.
   - Live roster of interested candidates accessible to placement coordinators.

7. **📱 Mobile-First PWA Experience:**
   - Installable on Android and iOS home screens.
   - Fixed 5-tab bottom navigation with safe-area insets.
   - Offline-capable Service Worker caching.

8. **🔐 Private Networks & Add Members:**
   - Everyone uses the same sign-up (name, phone, email, password, role). Registering on your own creates a **new, empty private network**: you only see content from people in your network.
   - **Add Members** (header ➕ icon) invites someone by phone number with a role. Who can add whom:

     | You are   | You can add                     |
     |-----------|---------------------------------|
     | Principal | HOD, Faculty / Staff, Student   |
     | HOD       | Faculty / Staff, Student (own department) |
     | Faculty   | Student (own department)        |
     | Student   | — nobody                        |

   - The invitee gets an SMS: *"Nia added you to their Campus Connect community as HOD. Click here to join: …/join/&lt;token&gt;"*. The link only works for that phone number. New users sign up from it; existing users sign in and accept (it also appears in their Notifications). They join the inviter's network with the assigned role.
   - Enforced server-side by `firestore.rules`: every document carries a `networkId` and cannot be read or written from another network.
   - **SMS delivery** uses Twilio via the backend (`server/.env`: `FIREBASE_PROJECT_ID`, `TWILIO_*`). Without it, the inviter gets "Open SMS app" / "Copy message" buttons to send the link themselves.
   - **Deploy rules + indexes** after pulling this change: `firebase deploy --only firestore` (uses `firebase.json`, `firestore.rules`, `firestore.indexes.json`).

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- Node.js (v18 or higher)
- npm or pnpm

### 2. Installation
Clone or navigate to the project directory:

```bash
cd "campus connect"

# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

---

## ⚙️ Environment Configuration

### Client (`client/.env`)
Copy `client/.env.example` to `client/.env`:
```env
# Firebase Configuration
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id

# Backend Server URL
VITE_SERVER_URL=http://localhost:5000

# Razorpay Public Key (Safe for frontend)
# If left empty, the app automatically enables Mock Payment mode for seamless testing
VITE_RAZORPAY_KEY_ID=
```

### Server (`server/.env`)
Copy `server/.env.example` to `server/.env`:
```env
PORT=5000
CLIENT_URL=http://localhost:5173

# Razorpay Test Mode Secret (Never exposed to client)
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
```

---

## 🏃 Running the Application

### Start the Backend Server (Terminal 1)
```bash
cd server
npm start
```
*Server will launch on `http://localhost:5000`.*

### Start the React Client (Terminal 2)
```bash
cd client
npm run dev
```
*Client will launch on `http://localhost:5173`.*

---

## 🌐 Deployment

Recommended setup: **Firebase Hosting** for the React client (already configured in `firebase.json`) and **Render** for the Express server.

### 1. Deploy the backend (Render)
1. Push the repo to GitHub, then on [render.com](https://render.com) choose **New → Web Service** and connect it.
2. Settings: **Root Directory** `server`, **Build Command** `npm install`, **Start Command** `npm start`.
3. Add environment variables from `server/.env.example` (`RAZORPAY_*`, `FIREBASE_PROJECT_ID`, `TWILIO_*`). Do **not** set `PORT` — Render provides it.
4. Verify: `https://<your-service>.onrender.com/api/health` should return `{"status":"ok"}`.

> The free tier sleeps when idle, so the first request after a while can take ~30s.

### 2. Configure the client for production
Create `client/.env.production` with the same keys as `client/.env.example`, pointing the server URL at Render:
```env
VITE_SERVER_URL=https://<your-service>.onrender.com
```

### 3. Deploy the frontend + Firestore rules (Firebase)
```bash
npm install -g firebase-tools
firebase login
firebase use <your-firebase-project-id>

npm run build                              # builds client/dist
firebase deploy --only hosting,firestore   # site + rules + indexes
```
The app goes live at `https://<project-id>.web.app`. The SPA rewrite in `firebase.json` makes deep links such as `/join/<token>` and page refreshes work.

### 4. Connect the pieces
- **Render:** set `CLIENT_URL=https://<project-id>.web.app` (CORS) and redeploy.
- **Firebase Console → Authentication → Settings → Authorized domains:** add your `.web.app` domain (and any custom domain), or sign-in will fail.

### 5. Smoke test
Sign up / log in, refresh on an inner page, buy a ticket and download the pass, scan it on Gate Check-In (camera requires HTTPS), send an invite and open the link, and install the PWA from a phone.

**Redeploying:** `npm run build && firebase deploy --only hosting` for the client; pushing to `main` auto-redeploys the server on Render.

---

## 👥 Demo Login Accounts

All test accounts use the password: `password123`

| Name | Role | Email | Department / Scope |
| :--- | :--- | :--- | :--- |
| **Dr. Arthur Sterling** | Principal | `principal@college.edu` | All Departments (Full Admin) |
| **Prof. Ananya Sen** | HOD | `hod.cs@college.edu` | Computer Science |
| **Dr. Rajesh Verma** | Faculty | `faculty.cs@college.edu` | Computer Science |
| **Rahul Sharma** | Student | `rahul.cs@college.edu` | Computer Science |
| **Sneha Patel** | Student | `sneha.it@college.edu` | IT |

> 💡 **Instant Demo Seeding:**  
> Simply click the **"Seed Demo Data"** button on the Home Dashboard to instantly populate your Firestore database with sample notices, events, passes, discussion threads, and placement drives!

---

## 🎯 5-Minute Demo Walkthrough

When presenting or demoing Campus Connect, follow this sequence:

1. **Dashboard & PWA Overview:**
   - Log in as **Rahul Sharma** (`rahul.cs@college.edu`).
   - Show the mobile-first bottom navigation bar and the pinned Important Notice banner.
   - Point out the active passes shortcut.

2. **Event Ticketing & Mock/Razorpay Payment:**
   - Navigate to **Events** tab. Toggle between **List** and **Calendar** views.
   - Open **Dandiya Night 2026** or **DJ Night**.
   - Select 2 passes and click **"Instant Demo: Mock Payment"** (or use Razorpay test mode).
   - Show the instant redirection to **My Passes** displaying the generated QR codes.

3. **Gate Check-In Demonstration:**
   - Log in as **Dr. Rajesh Verma** (Faculty).
   - Navigate to **Gate Pass Check-In** (`/gate-checkin`).
   - Enter a Ticket ID (e.g., from Rahul's pass) or scan the QR code.
   - See the **Green "ENTRY ALLOWED"** screen.
   - Scan the **same ticket a second time** to demonstrate anti-pass-sharing protection with the **Red "ALREADY USED"** warning!

4. **Executive Sales & Attendance Analytics:**
   - Log in as **Prof. Ananya Sen** (HOD).
   - Navigate to **Analytics Hub** (`/admin/sales`).
   - Review live revenue figures, turnout rates, and per-event tables.
   - Click **"Export Attendees CSV"** to download the clean roster spreadsheet.

5. **Real-Time Community Discussion:**
   - Navigate to **Discussion** tab.
   - Post a response in the LeetCode prep thread. Notice the real-time sync without page reloads.
   - Demonstrate the **Report** button and open the **Moderation Queue**.

6. **Placement & Training Hub:**
   - Navigate to **Placements** tab.
   - Browse Google and Amazon campus drives.
   - Tap **"Mark Interested"** and verify that the count updates.
   - Switch to Faculty view to inspect the registered applicant roster.

---

## 📖 Downloadable Interview Preparation Notes
A complete, 25-question viva and technical interview preparation guide is included in:
👉 [`CAMPUS_CONNECT_INTERVIEW_GUIDE.md`](./CAMPUS_CONNECT_INTERVIEW_GUIDE.md)

Covers system design, ACID transactions, optimistic locking, security rules, and architectural trade-offs.