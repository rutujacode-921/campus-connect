// ─────────────────────────────────────────────────────────
// Login Page
// One login page for everyone (all roles). New users create an account;
// invited users open their SMS link. Demo personas appear in demo mode only.
// ─────────────────────────────────────────────────────────
import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { GraduationCap, Eye, EyeOff, LogIn, Sparkles, Shield, User, Award, BookOpen, UserPlus, MessageSquare } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';

const QUICK_DEMO_USERS = [
  {
    label: 'Principal (Full Access)',
    name: 'Dr. Arthur Sterling',
    email: 'principal@college.edu',
    password: 'password123',
    role: 'principal',
    icon: Shield,
    color: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100',
  },
  {
    label: 'HOD (Computer Science)',
    name: 'Prof. Ananya Sen',
    email: 'hod.cs@college.edu',
    password: 'password123',
    role: 'hod',
    icon: Award,
    color: 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100',
  },
  {
    label: 'Faculty (CS / Gate Scanner)',
    name: 'Dr. Rajesh Verma',
    email: 'faculty.cs@college.edu',
    password: 'password123',
    role: 'faculty',
    icon: BookOpen,
    color: 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100',
  },
  {
    label: 'Student (Rahul - CS)',
    name: 'Rahul Sharma',
    email: 'rahul.cs@college.edu',
    password: 'password123',
    role: 'student',
    icon: User,
    color: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100',
  },
  {
    label: 'Student (Sneha - IT)',
    name: 'Sneha Patel',
    email: 'sneha.it@college.edu',
    password: 'password123',
    role: 'student',
    icon: User,
    color: 'bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100',
  },
];

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login, isMockMode } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Return to where the user was headed (e.g. an invitation link)
  const redirectTo = location.state?.from?.pathname || '/';

  async function handleSubmit(e) {
    if (e) e.preventDefault();

    if (!email.trim() || !password) {
      toast.error('Please enter your email and password');
      return;
    }

    setLoading(true);
    try {
      await login(email.trim(), password);
      toast.success('Welcome back to Campus Connect!');
      navigate(redirectTo, { replace: true });
    } catch (error) {
      console.error('Login error:', error);
      if (
        error.code === 'auth/user-not-found' ||
        error.code === 'auth/wrong-password' ||
        error.code === 'auth/invalid-credential'
      ) {
        toast.error('Invalid email or password');
      } else if (error.code === 'auth/too-many-requests') {
        toast.error('Too many attempts. Please try again later.');
      } else {
        toast.error(error.message || 'Login failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  // 1-Click Persona Login
  async function quickLogin(persona) {
    setEmail(persona.email);
    setPassword(persona.password);
    setLoading(true);
    try {
      await login(persona.email, persona.password);
      toast.success(`Logged in as ${persona.name} (${persona.role.toUpperCase()})`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      console.error('Quick login error:', err);
      toast.error('Could not log in as ' + persona.name);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-slate-50 to-purple-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        {/* Logo */}
        <div className="text-center">
          <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg shadow-indigo-200">
            <GraduationCap size={30} className="text-white" />
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Campus Connect</h1>
          <p className="text-xs text-slate-500 mt-1">Official Central College Web Portal</p>
        </div>


        {/* ── Standard Login Form ────────────────────────────── */}
        <div className="card p-6 border-slate-200 space-y-4">
          <h2 className="text-sm font-bold text-slate-800">Sign in to your account</h2>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.edu"
                className="input text-xs"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="input text-xs pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-2.5 text-xs font-semibold flex items-center justify-center gap-2 shadow"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <LogIn size={16} />
                  Sign In
                </>
              )}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 space-y-2">
            <p className="text-center text-xs text-slate-500">New to Campus Connect?</p>
            <Link
              to="/signup"
              className="btn-secondary w-full py-2.5 text-xs font-semibold flex items-center justify-center gap-2"
            >
              <UserPlus size={16} />
              Create a new account
            </Link>
            <p className="text-center text-[11px] text-slate-400 leading-snug">
              Principal, HOD, Faculty / Staff or Student: choose your role, department and college.
            </p>
          </div>
        </div>

        {/* ── Invitation hint ──────────────────────────────── */}
        <div className="flex items-start gap-2 text-[11px] text-slate-600 bg-white/80 border border-slate-200 rounded-xl p-3">
          <MessageSquare size={16} className="text-indigo-500 flex-shrink-0" />
          <p>
            <strong>Got an invitation?</strong> Open the link from your SMS to join that person's
            network directly. Your role is already set by them.
          </p>
        </div>

        {/* ── 1-Click Demo Login Grid (demo mode only) ─────────── */}
        {isMockMode && (
        <div className="card p-4 border-indigo-200 bg-white/90 shadow-sm space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
            <Sparkles size={16} className="text-indigo-600" />
            <span>Demo mode: 1-Click Test Personas</span>
          </div>
          <p className="text-[11px] text-slate-500 leading-tight">
            Click any account below to instantly explore that role's exact dashboard and permissions:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {QUICK_DEMO_USERS.map((user) => {
              const Icon = user.icon;
              return (
                <button
                  key={user.email}
                  type="button"
                  onClick={() => quickLogin(user)}
                  disabled={loading}
                  className={`p-2.5 rounded-xl border text-left transition flex items-center gap-2 ${user.color}`}
                >
                  <Icon size={16} className="flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate leading-tight">{user.name}</p>
                    <p className="text-[10px] opacity-80 uppercase tracking-wider font-semibold">{user.role}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
