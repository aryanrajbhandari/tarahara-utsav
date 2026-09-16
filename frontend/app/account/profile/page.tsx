'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { useAuthStore } from '@/lib/stores';
import { usersApi } from '@/lib/api';

export default function ProfilePage() {
  const { user, updateUser, logout } = useAuthStore();
  const router = useRouter();

  // Forms state
  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [updatingProfile, setUpdatingProfile] = useState(false);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  // Stats state
  const [stats, setStats] = useState({ total_bookings: 0, total_orders: 0, total_tickets: 0 });
  const [loadingStats, setLoadingStats] = useState(true);

  // Deactivate state
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  useEffect(() => {
    usersApi.activitySummary()
      .then((r) => setStats(r.data))
      .catch((err) => console.error('Failed to load activity summary', err))
      .finally(() => setLoadingStats(false));
  }, []);

  async function handleUpdateProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      return toast.error('First and last name are required.');
    }
    setUpdatingProfile(true);
    try {
      await usersApi.updateMe({ first_name: firstName, last_name: lastName, phone });
      updateUser({ first_name: firstName, last_name: lastName, phone });
      toast.success('Profile updated successfully!');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to update profile.');
    } finally {
      setUpdatingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      return toast.error('All password fields are required.');
    }
    if (newPassword !== confirmPassword) {
      return toast.error('New passwords do not match.');
    }
    if (newPassword.length < 8) {
      return toast.error('New password must be at least 8 characters.');
    }

    setChangingPassword(true);
    try {
      await usersApi.changePassword({ current_password: currentPassword, new_password: newPassword });
      toast.success('Password changed successfully! Please log in again.');
      logout();
      router.push('/login');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to change password.');
    } finally {
      setChangingPassword(false);
    }
  }

  async function handleDeactivateAccount() {
    try {
      await usersApi.deleteMe();
      toast.success('Account deactivated. Goodbye!');
      logout();
      router.push('/');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to deactivate account.');
    }
  }

  return (
    <div className="pt-[60px] max-w-5xl mx-auto px-6 py-12">
      <h1 className="font-serif text-3xl font-light mb-8">My Profile</h1>

      {/* Grid: Profile Cards & Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-12">
        {/* Left Card: Summary */}
        <div className="lg:col-span-1 bg-white border border-stone-200 rounded-3xl p-6 flex flex-col items-center text-center shadow-sm">
          <div className="w-24 h-24 bg-amber-100 text-amber-800 rounded-full flex items-center justify-center font-serif text-4xl mb-4 font-light border border-amber-200">
            {firstName?.[0] || user?.first_name?.[0]}
          </div>
          <h2 className="font-serif text-2xl font-light">{user?.first_name} {user?.last_name}</h2>
          <p className="text-stone-400 text-sm mt-1">{user?.email}</p>
          <span className="mt-4 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider bg-stone-100 text-stone-600 rounded-full">
            {user?.role}
          </span>
          <hr className="w-full border-stone-100 my-6" />
          <div className="w-full text-left space-y-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">Phone</p>
              <p className="text-sm font-medium text-stone-800">{user?.phone || 'Not provided'}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">Account Status</p>
              <p className="text-sm font-medium text-green-600 flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-green-500 rounded-full" /> Active
              </p>
            </div>
          </div>
        </div>

        {/* Right Area: Stats Cards */}
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-white border border-stone-200 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
            <span className="text-3xl">📅</span>
            <div>
              <p className="text-3xl font-serif font-light mt-4">
                {loadingStats ? '...' : stats.total_bookings}
              </p>
              <p className="text-stone-400 text-xs mt-1 uppercase tracking-wide">Hotel Bookings</p>
            </div>
          </div>
          <div className="bg-white border border-stone-200 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
            <span className="text-3xl">🎟️</span>
            <div>
              <p className="text-3xl font-serif font-light mt-4">
                {loadingStats ? '...' : stats.total_tickets}
              </p>
              <p className="text-stone-400 text-xs mt-1 uppercase tracking-wide">Event Tickets</p>
            </div>
          </div>
          <div className="bg-white border border-stone-200 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
            <span className="text-3xl">🛍️</span>
            <div>
              <p className="text-3xl font-serif font-light mt-4">
                {loadingStats ? '...' : stats.total_orders}
              </p>
              <p className="text-stone-400 text-xs mt-1 uppercase tracking-wide">Shop Orders</p>
            </div>
          </div>
        </div>
      </div>

      {/* Grid: Forms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Form 1: Edit profile */}
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="bg-white border border-stone-200 rounded-3xl p-6 shadow-sm">
          <h3 className="font-serif text-xl font-light mb-6">Profile Settings</h3>
          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">First Name</label>
                <input type="text" value={firstName} onChange={(e) => setFirstName(e.target.value)}
                  className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-400 transition" />
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Last Name</label>
                <input type="text" value={lastName} onChange={(e) => setLastName(e.target.value)}
                  className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-400 transition" />
              </div>
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Phone Number</label>
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. +977 9800000000"
                className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-400 transition" />
            </div>
            <button type="submit" disabled={updatingProfile}
              className="bg-stone-900 text-amber-400 font-semibold py-2.5 px-6 rounded-xl border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all text-xs disabled:opacity-40">
              {updatingProfile ? 'Saving…' : 'Save Changes'}
            </button>
          </form>
        </motion.div>

        {/* Form 2: Change password */}
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-white border border-stone-200 rounded-3xl p-6 shadow-sm">
          <h3 className="font-serif text-xl font-light mb-6">Security Settings</h3>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Current Password</label>
              <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-400 transition" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">New Password</label>
                <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-400 transition" />
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Confirm New Password</label>
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-400 transition" />
              </div>
            </div>
            <button type="submit" disabled={changingPassword}
              className="bg-stone-900 text-amber-400 font-semibold py-2.5 px-6 rounded-xl border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all text-xs disabled:opacity-40">
              {changingPassword ? 'Updating…' : 'Update Password'}
            </button>
          </form>
        </motion.div>
      </div>

      {/* Danger Zone */}
      <div className="mt-12 bg-red-50/50 border border-red-200/55 rounded-3xl p-6">
        <h3 className="font-serif text-xl text-red-800 font-light mb-2">Danger Zone</h3>
        <p className="text-stone-500 text-xs mb-4">Deactivating your account will disable your profile and prevent you from signing in. This action is reversible by system administrators.</p>
        
        {confirmDeactivate ? (
          <div className="flex items-center gap-3">
            <button onClick={handleDeactivateAccount} className="bg-red-600 hover:bg-red-700 text-white text-xs font-semibold py-2.5 px-5 rounded-xl transition-all">
              Yes, deactivate my account
            </button>
            <button onClick={() => setConfirmDeactivate(false)} className="border border-stone-200 text-stone-600 text-xs font-medium py-2.5 px-5 rounded-xl hover:bg-white transition-all">
              Cancel
            </button>
          </div>
        ) : (
          <button onClick={() => setConfirmDeactivate(true)} className="bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 text-xs font-semibold py-2.5 px-5 rounded-xl transition-all">
            Deactivate Account
          </button>
        )}
      </div>
    </div>
  );
}
