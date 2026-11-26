// ─────────────────────────────────────────────────────────
// Profile Page
// Shows user info, role, department, and logout
// Also has admin panel for principal to manage roles
// ─────────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, User, Shield, Building2, Mail, Users, Phone, UserPlus, Network, School, BellRing } from 'lucide-react';
import { requestPushPermission } from '../lib/messaging';
import {
  appCollection as collection,
  appGetDocs as getDocs,
  appQuery as query,
  appWhere as where,
  appDoc as doc,
  appUpdateDoc as updateDoc,
} from '../lib/dataService';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { ROLE_LABELS, ROLES, DEPARTMENTS } from '../utils/constants';
import { canAssignRoles, canAddMembers } from '../utils/permissions';
import RoleBadge from '../components/common/RoleBadge';
import Modal from '../components/common/Modal';
import toast from 'react-hot-toast';

export default function ProfilePage() {
  const { userData, logout } = useAuth();
  const navigate = useNavigate();
  const [showRoleManager, setShowRoleManager] = useState(false);
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Handle logout
  async function handleLogout() {
    try {
      await logout();
      navigate('/login');
      toast.success('Logged out successfully');
    } catch (error) {
      toast.error('Failed to logout');
    }
  }

  // Load the members of this principal's network (for the role manager).
  // Only people inside your own network are listed.
  async function loadUsers() {
    setLoadingUsers(true);
    try {
      const snapshot = await getDocs(
        query(collection(db, 'users'), where('networkId', '==', userData.networkId))
      );
      const userList = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((u) => u.id !== userData.id);
      setUsers(userList);
    } catch (error) {
      toast.error('Failed to load users');
    } finally {
      setLoadingUsers(false);
    }
  }

  // Update a user's role
  async function updateUserRole(userId, newRole) {
    try {
      await updateDoc(doc(db, 'users', userId), { role: newRole });
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u))
      );
      toast.success('Role updated');
    } catch (error) {
      toast.error('Failed to update role');
    }
  }

  return (
    <div className="page-container animate-fade-in">
      <h1 className="section-heading">Profile</h1>

      {/* Profile Card */}
      <div className="card mb-4">
        {/* Avatar */}
        <div className="flex items-center gap-4 mb-6">
          <div className="w-16 h-16 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center text-2xl font-bold">
            {userData?.name?.charAt(0)?.toUpperCase() || '?'}
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900">{userData?.name}</h2>
            <RoleBadge role={userData?.role} />
          </div>
        </div>

        {/* Info rows */}
        <div className="space-y-3">
          <div className="flex items-center gap-3 text-sm">
            <Mail size={18} className="text-gray-400" />
            <span className="text-gray-600">{userData?.email}</span>
          </div>
          {userData?.phone && (
            <div className="flex items-center gap-3 text-sm">
              <Phone size={18} className="text-gray-400" />
              <span className="text-gray-600">{userData.phone}</span>
            </div>
          )}
          {userData?.college && (
            <div className="flex items-center gap-3 text-sm">
              <School size={18} className="text-gray-400" />
              <span className="text-gray-600">{userData.college}</span>
            </div>
          )}
          <div className="flex items-center gap-3 text-sm">
            <Network size={18} className="text-gray-400" />
            <span className="text-gray-600">
              {userData?.networkId === userData?.id ? 'Owner of your own network' : 'Member of an invited network'}
            </span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <Building2 size={18} className="text-gray-400" />
            <span className="text-gray-600">{userData?.department}</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <Shield size={18} className="text-gray-400" />
            <span className="text-gray-600">{ROLE_LABELS[userData?.role]}</span>
          </div>
        </div>
      </div>

      {/* Quick links */}
      <div className="space-y-2 mb-6">
        {userData?.role === ROLES.STUDENT && (
          <button
            onClick={() => navigate('/my-tickets')}
            className="w-full card flex items-center gap-3 hover:bg-gray-50 transition-colors"
          >
            <span className="text-xl">🎫</span>
            <span className="font-medium text-gray-700">My Tickets</span>
          </button>
        )}

        {canAddMembers(userData?.role) && (
          <button
            onClick={() => navigate('/members')}
            className="w-full card flex items-center gap-3 hover:bg-gray-50 transition-colors"
          >
            <UserPlus size={20} className="text-indigo-600" />
            <span className="font-medium text-gray-700">Add Members</span>
          </button>
        )}

        {canAssignRoles(userData?.role) && (
          <button
            onClick={() => {
              setShowRoleManager(true);
              loadUsers();
            }}
            className="w-full card flex items-center gap-3 hover:bg-gray-50 transition-colors"
          >
            <Users size={20} className="text-indigo-600" />
            <span className="font-medium text-gray-700">Manage User Roles</span>
          </button>
        )}

        <button
          onClick={async () => {
            try {
              const res = await requestPushPermission(userData?.id);
              toast.success(
                res.mode === 'fcm'
                  ? 'Push notifications enabled via Firebase Cloud Messaging!'
                  : 'Browser push alerts enabled!'
              );
            } catch (err) {
              toast.error(err.message || 'Could not enable push notifications');
            }
          }}
          className="w-full card flex items-center justify-between hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <BellRing size={20} className="text-indigo-600" />
            <span className="font-medium text-gray-700">Enable Push Notifications</span>
          </div>
          {userData?.pushEnabled && (
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
              Active
            </span>
          )}
        </button>
      </div>

      {/* Logout button */}
      <button
        onClick={handleLogout}
        className="w-full flex items-center justify-center gap-2 py-3 text-red-600 font-medium border border-red-200 rounded-xl hover:bg-red-50 transition-colors"
      >
        <LogOut size={18} />
        Sign Out
      </button>

      {/* Role Manager Modal (Principal only) */}
      <Modal
        open={showRoleManager}
        onClose={() => setShowRoleManager(false)}
        title="Manage User Roles"
      >
        {loadingUsers ? (
          <div className="flex justify-center py-8">
            <div className="w-8 h-8 border-4 border-gray-200 border-t-indigo-600 rounded-full animate-spin" />
          </div>
        ) : (
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {users.map((user) => (
              <div
                key={user.id}
                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
              >
                <div>
                  <p className="font-medium text-sm text-gray-900">{user.name}</p>
                  <p className="text-xs text-gray-500">{user.email} • {user.department}</p>
                </div>
                <select
                  value={user.role}
                  onChange={(e) => updateUserRole(user.id, e.target.value)}
                  className="text-sm border border-gray-300 rounded-lg px-2 py-1"
                >
                  {Object.entries(ROLE_LABELS).filter(([value]) => value !== ROLES.PRINCIPAL).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
