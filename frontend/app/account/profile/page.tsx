'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { useAuthStore } from '@/lib/stores';
import { usersApi } from '@/lib/api';
import Link from 'next/link';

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
    <div className="pt-28 pb-20 min-h-screen bg-[#FAF8F5]">
      <div className="max-w-5xl mx-auto px-6 sm:px-8 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E6E1D8]">
          <div>
            <span className="editorial-pretitle">Account Identity</span>
            <h1 className="font-serif text-3xl sm:text-4xl font-light text-[#181716]">
              Member Profile &amp; Security
            </h1>
            <p className="text-stone-500 text-xs sm:text-sm mt-1 font-light">
              Manage your personal credentials, contact details, and security passwords.
            </p>
          </div>
          <Link href="/account" className="text-xs text-[#A07840] hover:text-[#8A1F2D] font-medium transition-colors">
            ← Return to Member Desk
          </Link>
        </div>

        {/* Grid: Profile Summary & Stats */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Card: Summary */}
          <div className="lg:col-span-1 bg-white border border-[#E6E1D8] rounded-[2px] p-6 sm:p-8 flex flex-col items-center text-center shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
            <div className="w-20 h-20 bg-[#0E0F12] text-[#C5A059] border border-[#C5A059]/40 rounded-[2px] flex items-center justify-center font-serif text-3xl mb-4 font-light">
              {firstName?.[0] || user?.first_name?.[0] || 'M'}
            </div>
            <h2 className="font-serif text-2xl font-light text-[#181716]">{user?.first_name} {user?.last_name}</h2>
            <p className="text-stone-400 text-xs mt-1 font-mono">{user?.email}</p>
            <span className="mt-3 px-3 py-0.5 text-[9px] font-semibold uppercase tracking-wider bg-[#8A1F2D] text-white rounded-[1px]">
              {user?.role}
            </span>
            <hr className="w-full border-[#F0ECE4] my-6" />
            <div className="w-full text-left space-y-3 text-xs">
              <div>
                <span className="text-[9px] font-semibold uppercase tracking-wider text-stone-400 block mb-0.5">Phone Number</span>
                <span className="font-medium text-[#181716]">{user?.phone || 'Not provided'}</span>
              </div>
              <div>
                <span className="text-[9px] font-semibold uppercase tracking-wider text-stone-400 block mb-0.5">Account Status</span>
                <span className="font-medium text-emerald-700 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-emerald-600 rounded-full" /> Verified Active
                </span>
              </div>
            </div>
          </div>

          {/* Right Area: Stats Cards */}
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="bg-white border border-[#E6E1D8] rounded-[2px] p-6 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex flex-col justify-between">
              <span className="text-3xl">🏛️</span>
              <div>
                <p className="text-3xl font-serif font-light text-[#181716] mt-4">
                  {loadingStats ? '...' : stats.total_bookings}
                </p>
                <p className="text-stone-400 text-[10px] uppercase tracking-wider mt-1 font-medium">Party Palace Bookings</p>
              </div>
            </div>
            <div className="bg-white border border-[#E6E1D8] rounded-[2px] p-6 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex flex-col justify-between">
              <span className="text-3xl">🎟️</span>
              <div>
                <p className="text-3xl font-serif font-light text-[#181716] mt-4">
                  {loadingStats ? '...' : stats.total_tickets}
                </p>
                <p className="text-stone-400 text-[10px] uppercase tracking-wider mt-1 font-medium">Event Passes</p>
              </div>
            </div>
            <div className="bg-white border border-[#E6E1D8] rounded-[2px] p-6 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex flex-col justify-between">
              <span className="text-3xl">🛍️</span>
              <div>
                <p className="text-3xl font-serif font-light text-[#181716] mt-4">
                  {loadingStats ? '...' : stats.total_orders}
                </p>
                <p className="text-stone-400 text-[10px] uppercase tracking-wider mt-1 font-medium">Marketplace Orders</p>
              </div>
            </div>
          </div>
        </div>

        {/* Grid: Forms */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Form 1: Edit profile */}
          <div className="bg-white border border-[#E6E1D8] rounded-[2px] p-6 sm:p-8 shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
            <span className="editorial-pretitle">Contact Particulars</span>
            <h3 className="font-serif text-xl sm:text-2xl font-light text-[#181716] mb-6">Profile Settings</h3>
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-[#726D64] block mb-1.5">First Name</label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] transition bg-[#FAF8F5]/50"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-[#726D64] block mb-1.5">Last Name</label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] transition bg-[#FAF8F5]/50"
                  />
                </div>
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-[#726D64] block mb-1.5">Phone Number</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +977 9800000000"
                  className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] transition bg-[#FAF8F5]/50"
                />
              </div>
              <button
                type="submit"
                disabled={updatingProfile}
                className="btn-resort-primary py-2.5 px-6 text-xs disabled:opacity-40"
              >
                {updatingProfile ? 'Saving…' : 'Save Changes'}
              </button>
            </form>
          </div>

          {/* Form 2: Change password */}
          <div className="bg-white border border-[#E6E1D8] rounded-[2px] p-6 sm:p-8 shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
            <span className="editorial-pretitle">Security Credentials</span>
            <h3 className="font-serif text-xl sm:text-2xl font-light text-[#181716] mb-6">Security Settings</h3>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-[#726D64] block mb-1.5">Current Password</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] transition bg-[#FAF8F5]/50"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-[#726D64] block mb-1.5">New Password</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] transition bg-[#FAF8F5]/50"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-[#726D64] block mb-1.5">Confirm New Password</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] transition bg-[#FAF8F5]/50"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={changingPassword}
                className="btn-resort-primary py-2.5 px-6 text-xs disabled:opacity-40"
              >
                {changingPassword ? 'Updating…' : 'Update Password'}
              </button>
            </form>
          </div>
        </div>

        {/* Danger Zone */}
        <div className="bg-red-50/60 border border-red-200/80 rounded-[2px] p-6 sm:p-8">
          <span className="text-[9px] uppercase tracking-widest font-semibold text-red-800 block mb-1">Account Actions</span>
          <h3 className="font-serif text-xl text-red-900 font-light mb-2">Deactivate Account</h3>
          <p className="text-stone-600 text-xs mb-4 font-light max-w-xl">
            Deactivating your account will suspend your profile and prevent you from signing in. This action can only be reversed by reaching out to Tarahara Utsav support.
          </p>
          
          {confirmDeactivate ? (
            <div className="flex items-center gap-3">
              <button
                onClick={handleDeactivateAccount}
                className="bg-red-700 hover:bg-red-800 text-white text-xs font-semibold py-2 px-5 rounded-[1px] transition-all"
              >
                Yes, deactivate my account
              </button>
              <button
                onClick={() => setConfirmDeactivate(false)}
                className="border border-[#E6E1D8] bg-white text-stone-600 text-xs font-medium py-2 px-5 rounded-[1px] hover:bg-stone-50 transition-all"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmDeactivate(true)}
              className="border border-red-300 text-red-700 bg-white hover:bg-red-50 text-xs font-semibold py-2 px-5 rounded-[1px] transition-all"
            >
              Deactivate Account
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
