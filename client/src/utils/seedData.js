// ─────────────────────────────────────────────────────────
// Demo Data Seeder for Campus Connect
// Populates Firestore with demo users, sample announcements,
// events (Dandiya Night, DJ Night, Yukti), discussion threads with replies,
// and placement & training posts.
// Everything is created inside the given network (the seeding user's network).
// ─────────────────────────────────────────────────────────
import {
  appCollection as collection,
  appDoc as doc,
  appSetDoc as setDoc,
  appAddDoc as addDoc,
  appServerTimestamp as serverTimestamp,
} from '../lib/dataService';
import { db } from '../lib/firebase';
import { ROLES, DEPARTMENTS, ALL_DEPARTMENTS, EVENT_STATUS } from './constants';

export const DEMO_ACCOUNTS = [
  {
    uid: 'demo_principal_01',
    name: 'Dr. Arthur Sterling',
    email: 'principal@college.edu',
    role: ROLES.PRINCIPAL,
    department: ALL_DEPARTMENTS,
    password: 'password123',
  },
  {
    uid: 'demo_hod_01',
    name: 'Prof. Ananya Sen',
    email: 'hod.cs@college.edu',
    role: ROLES.HOD,
    department: 'Computer Science',
    password: 'password123',
  },
  {
    uid: 'demo_faculty_01',
    name: 'Dr. Rajesh Verma',
    email: 'faculty.cs@college.edu',
    role: ROLES.FACULTY,
    department: 'Computer Science',
    password: 'password123',
  },
  {
    uid: 'demo_student_01',
    name: 'Rahul Sharma',
    email: 'rahul.cs@college.edu',
    role: ROLES.STUDENT,
    department: 'Computer Science',
    password: 'password123',
  },
  {
    uid: 'demo_student_02',
    name: 'Sneha Patel',
    email: 'sneha.it@college.edu',
    role: ROLES.STUDENT,
    department: 'IT',
    password: 'password123',
  },
];

export async function seedDemoData(networkId) {
  if (!networkId) throw new Error('A networkId is required to seed demo data');
  console.log('Seeding demo data into Firestore...');

  // 1. Seed Demo User Profiles into 'users' collection
  for (const user of DEMO_ACCOUNTS) {
    const userRef = doc(db, 'users', user.uid);
    await setDoc(userRef, {
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      networkId,
      createdAt: serverTimestamp(),
    }, { merge: true });
  }

  // 2. Seed Sample Announcements
  const sampleAnnouncements = [
    {
      title: 'End-Semester Examination Schedule Declared',
      message: 'The final examination timetable for all undergraduate and postgraduate engineering branches has been published. Hall tickets will be downloadable next Monday from the student portal. Attendance below 75% requires prior dean approval.',
      target: ALL_DEPARTMENTS,
      important: true,
      postedBy: 'demo_principal_01',
      postedByName: 'Dr. Arthur Sterling',
      postedByRole: ROLES.PRINCIPAL,
      department: ALL_DEPARTMENTS,
    },
    {
      title: 'Computer Science Hackathon & Project Expo 2026',
      message: 'Registrations are now open for the Annual CS Department Hackathon. Teams of 2 to 4 members may register. Cash prizes worth ₹75,000 to be won. Industry mentors from Microsoft and Google will be judging.',
      target: 'Computer Science',
      important: true,
      postedBy: 'demo_hod_01',
      postedByName: 'Prof. Ananya Sen',
      postedByRole: ROLES.HOD,
      department: 'Computer Science',
    },
    {
      title: 'IT Lab Maintenance Notice & Cloud Migration',
      message: 'The Advanced Networking and Cloud Computing lab in Block C will remain closed this Saturday from 9 AM to 3 PM for scheduled high-speed server upgrades.',
      target: 'IT',
      important: false,
      postedBy: 'demo_faculty_01',
      postedByName: 'Dr. Rajesh Verma',
      postedByRole: ROLES.FACULTY,
      department: 'Computer Science',
    },
    {
      title: 'Mechanical Workshop Safety Protocol Review',
      message: 'All 3rd and 5th-semester mechanical students are requested to wear industrial safety gear during the lathe and foundry practical sessions starting this week.',
      target: 'Mechanical',
      important: false,
      postedBy: 'demo_principal_01',
      postedByName: 'Dr. Arthur Sterling',
      postedByRole: ROLES.PRINCIPAL,
      department: ALL_DEPARTMENTS,
    },
  ];

  for (const ann of sampleAnnouncements) {
    await addDoc(collection(db, 'announcements'), {
      ...ann,
      networkId,
      createdAt: serverTimestamp(),
    });
  }

  // 3. Seed Featured Events (Dandiya Night, DJ Night, Yukti)
  const sampleEvents = [
    {
      title: 'Dandiya Night 2026',
      description: 'The biggest traditional cultural night of the season! Join with your friends in traditional attire for lively garba and dandiya beats, food stalls, and best-dressed prizes.',
      venue: 'College Main Amphitheatre & Grounds',
      date: '2026-11-14T18:30',
      price: 150, // ₹150 Paid event
      capacity: 250,
      ticketsSold: 0,
      status: EVENT_STATUS.UPCOMING,
      createdBy: 'demo_principal_01',
      createdByName: 'Dr. Arthur Sterling',
    },
    {
      title: 'Campus DJ Night & EDM Fest',
      description: 'An electrifying musical evening featuring renowned guest DJs, high-energy sound systems, and laser shows. Gates open at 6:30 PM. Only valid ticket holders will be admitted.',
      venue: 'Sports Complex Indoor Arena',
      date: '2026-11-20T19:00',
      price: 200, // ₹200 Paid event
      capacity: 300,
      ticketsSold: 0,
      status: EVENT_STATUS.UPCOMING,
      createdBy: 'demo_hod_01',
      createdByName: 'Prof. Ananya Sen',
    },
    {
      title: 'Yukti National Tech Fest 2026',
      description: 'Annual National Level Technical Symposium featuring robot wars, paper presentations, competitive coding, hackathons, and keynote lectures by industry pioneers.',
      venue: 'Campus Tech Park & Auditorium',
      date: '2026-11-05T09:30',
      price: 0, // Free event
      capacity: 500,
      ticketsSold: 0,
      status: EVENT_STATUS.ONGOING, // Live event for demonstration
      createdBy: 'demo_principal_01',
      createdByName: 'Dr. Arthur Sterling',
    },
  ];

  for (const evt of sampleEvents) {
    await addDoc(collection(db, 'events'), {
      ...evt,
      networkId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 4. Seed Discussion Threads with Nested Replies
  const sampleThreads = [
    {
      title: 'Tips for clearing Google & Amazon campus technical rounds?',
      message: 'Hey seniors! With campus recruitment season around the corner, what topics should we prioritize for DSA and system design? Any specific LeetCode blind-75 recommendations?',
      authorId: 'demo_student_01',
      authorName: 'Rahul Sharma',
      authorRole: ROLES.STUDENT,
      authorDepartment: 'Computer Science',
      replyCount: 2,
      replies: [
        {
          message: 'Focus deeply on Graphs (BFS/DFS), Dynamic Programming, and Heap problems. Make sure you can write clean, syntax-error-free code on a whiteboard or Google Docs.',
          authorId: 'demo_faculty_01',
          authorName: 'Dr. Rajesh Verma',
          authorRole: ROLES.FACULTY,
          authorDepartment: 'Computer Science',
        },
        {
          message: 'Also practice mock behavioral questions using the STAR methodology. Communication is 50% of the interview score!',
          authorId: 'demo_student_02',
          authorName: 'Sneha Patel',
          authorRole: ROLES.STUDENT,
          authorDepartment: 'IT',
        },
      ],
    },
    {
      title: 'Lost Campus ID Card near Library Lawn',
      message: 'I misplaced my blue lanyard student ID card near the main central library around 3 PM today. If anyone found it, please let me know or deposit at the security desk!',
      authorId: 'demo_student_02',
      authorName: 'Sneha Patel',
      authorRole: ROLES.STUDENT,
      authorDepartment: 'IT',
      replyCount: 1,
      replies: [
        {
          message: 'I saw one deposited at the security main gate around 4 PM! Check with guard Bhaskar.',
          authorId: 'demo_student_01',
          authorName: 'Rahul Sharma',
          authorRole: ROLES.STUDENT,
          authorDepartment: 'Computer Science',
        },
      ],
    },
  ];

  for (const thr of sampleThreads) {
    const { replies, ...threadData } = thr;
    const threadDoc = await addDoc(collection(db, 'threads'), {
      ...threadData,
      networkId,
      createdAt: serverTimestamp(),
    });

    if (replies && replies.length > 0) {
      for (const rep of replies) {
        await addDoc(collection(db, 'threads', threadDoc.id, 'replies'), {
          ...rep,
          createdAt: serverTimestamp(),
        });
      }
    }
  }

  // 5. Seed Placement & Training Hub Posts
  const samplePlacements = [
    {
      type: 'drive',
      title: 'Google India Campus Hiring 2026 — Software Engineer (L3)',
      company: 'Google',
      role: 'Associate Software Engineer',
      eligibility: 'B.Tech / M.Tech in CS/IT with CGPA >= 8.0, No active backlogs',
      driveDate: '2026-12-02 at 9:00 AM (Online Assessment)',
      applyUrl: 'https://careers.google.com',
      description: 'Google is visiting our campus for recruitment of fresh software engineering talent. The process includes online coding challenge, technical interviews, and Googliness assessment.',
      postedBy: 'demo_principal_01',
      postedByName: 'Dr. Arthur Sterling',
      postedByRole: ROLES.PRINCIPAL,
      department: ALL_DEPARTMENTS,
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
    },
    {
      type: 'drive',
      title: 'Amazon Development Centre Recruitment — SDE-1',
      company: 'Amazon',
      role: 'Software Development Engineer 1',
      eligibility: 'All Engineering branches with CGPA >= 7.0',
      driveDate: '2026-11-28 at 10:00 AM',
      applyUrl: 'https://amazon.jobs',
      description: 'Exciting opportunities with Amazon AWS and Retail engineering teams. Candidates must be proficient in Data Structures, OOP, and Problem Solving.',
      postedBy: 'demo_hod_01',
      postedByName: 'Prof. Ananya Sen',
      postedByRole: ROLES.HOD,
      department: 'Computer Science',
      interestedUsers: [],
      interestedCount: 0,
    },
    {
      type: 'preparation',
      title: 'Comprehensive DSA & Technical Interview Master Guide',
      category: 'Data Structures & Algorithms',
      applyUrl: 'https://leetcode.com/explore',
      description: 'Curated handbook containing high-frequency interview questions on Trees, Tries, Graphs, and Dynamic Programming with detailed complexity breakdowns.',
      postedBy: 'demo_faculty_01',
      postedByName: 'Dr. Rajesh Verma',
      postedByRole: ROLES.FACULTY,
      department: 'Computer Science',
    },
    {
      type: 'training',
      title: 'Masterclass: Cloud Native Microservices with Kubernetes',
      speaker: 'Siddharth Rao (Principal Cloud Architect, AWS)',
      driveDate: 'Saturday, Nov 8, 2026 • 10:30 AM to 1:30 PM',
      applyUrl: 'https://meet.google.com',
      description: 'Hands-on practical workshop covering Docker containers, Kubernetes orchestrations, CI/CD pipelines, and microservice deployment patterns.',
      postedBy: 'demo_hod_01',
      postedByName: 'Prof. Ananya Sen',
      postedByRole: ROLES.HOD,
      department: 'Computer Science',
    },
  ];

  for (const place of samplePlacements) {
    await addDoc(collection(db, 'placementPosts'), {
      ...place,
      networkId,
      createdAt: serverTimestamp(),
    });
  }

  // 6. Seed Sample Notifications
  const sampleNotifications = [
    {
      title: '📢 End-Semester Examination Schedule Declared',
      message: 'Final exam timetable is published. Verify your exam dates on the college portal.',
      type: 'announcement',
      targetUsers: ['demo_student_01', 'demo_student_02'],
      read: false,
    },
    {
      title: '🚀 Google Campus Drive Announced',
      message: 'Google is hiring Associate Software Engineers. Mark interested and apply.',
      type: 'placement',
      targetUsers: ['demo_student_01', 'demo_student_02'],
      read: false,
    },
  ];

  for (const notif of sampleNotifications) {
    await addDoc(collection(db, 'notifications'), {
      ...notif,
      networkId,
      createdAt: serverTimestamp(),
    });
  }

  console.log('Seeding completed successfully!');
  return true;
}

