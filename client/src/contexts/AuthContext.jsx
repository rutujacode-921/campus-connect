// ─────────────────────────────────────────────────────────
// Auth Context
// Provides authentication state and user data to the app
// Supports both Real Firebase and Zero-Config Offline Demo mode.
// ─────────────────────────────────────────────────────────
import { createContext, useContext, useState, useEffect } from 'react';
import {
  appLogin,
  appSignup,
  appLogout,
  appOnAuthStateChanged,
  appGetDoc,
  appSetDoc,
  appDoc,
  appServerTimestamp,
  isMockMode,
} from '../lib/dataService';
import { db } from '../lib/firebase';
import { ROLES } from '../utils/constants';

const AuthContext = createContext(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  // ── Listen for auth state changes ──────────────────────
  useEffect(() => {
    const unsubscribe = appOnAuthStateChanged(async (user) => {
      setCurrentUser(user);

      if (user) {
        try {
          const userDoc = await appGetDoc(appDoc(db, 'users', user.uid));
          if (userDoc.exists()) {
            setUserData({ id: user.uid, ...userDoc.data() });
          } else {
            // Default fallback if profile missing
            setUserData({
              id: user.uid,
              name: user.displayName || 'Scholar',
              email: user.email,
              role: ROLES.STUDENT,
              department: 'Computer Science',
            });
          }
        } catch (err) {
          console.error('Error fetching user profile:', err);
        }
      } else {
        setUserData(null);
      }

      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // ── Sign Up ────────────────────────────────────────────
  async function signup(email, password, name, department) {
    const res = await appSignup(email, password, name, department);
    const user = res.user;

    const userDocData = {
      name,
      email,
      role: ROLES.STUDENT,
      department,
      createdAt: appServerTimestamp(),
    };

    await appSetDoc(appDoc(db, 'users', user.uid), userDocData);
    setUserData({ id: user.uid, ...userDocData });
    return user;
  }

  // ── Login ──────────────────────────────────────────────
  async function login(email, password) {
    const res = await appLogin(email, password);
    const user = res.user;

    const userDoc = await appGetDoc(appDoc(db, 'users', user.uid));
    if (userDoc.exists()) {
      setUserData({ id: user.uid, ...userDoc.data() });
    }
    return user;
  }

  // ── Logout ─────────────────────────────────────────────
  async function logout() {
    await appLogout();
    setCurrentUser(null);
    setUserData(null);
  }

  // ── Refresh user data ──────────────────────────────────
  async function refreshUserData() {
    if (currentUser) {
      const userDoc = await appGetDoc(appDoc(db, 'users', currentUser.uid));
      if (userDoc.exists()) {
        setUserData({ id: currentUser.uid, ...userDoc.data() });
      }
    }
  }

  const value = {
    currentUser,
    userData,
    loading,
    signup,
    login,
    logout,
    refreshUserData,
    isMockMode,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
