'use client';

import { useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { authApi } from '@/lib/api';

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const rawToken = searchParams.get('token');
  const token = rawToken ? rawToken.trim() : '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return toast.error('Password must be at least 8 characters.');
    if (password !== confirm) return toast.error('Passwords do not match.');
    if (!token) return toast.error('Invalid reset link. Please request a new one.');

    setSubmitting(true);
    setErrorMessage('');
    try {
      await authApi.resetPassword(token, password);
      setDone(true);
      toast.success('Password reset successfully!');
      setTimeout(() => router.push('/login'), 3000);
    } catch (e: any) {
      const msg = e?.response?.data?.detail || 'This reset link is invalid, expired, or a newer link was requested.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 px-4">
        <div className="bg-white rounded-3xl shadow-xl border border-stone-200 p-8 sm:p-10 max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto mb-6">
            <span className="text-3xl text-amber-600">ℹ</span>
          </div>
          <h1 className="font-serif text-2xl font-light text-stone-900 mb-2">Invalid Reset Link</h1>
          <p className="text-stone-500 text-sm mb-6 leading-relaxed">
            This password reset link is missing a valid token. Please check your email or request a new reset link.
          </p>
          <Link
            href="/forgot-password"
            className="block w-full bg-stone-900 text-amber-400 font-semibold py-3 px-6 rounded-xl text-sm hover:bg-amber-400 hover:text-stone-900 transition-all text-center"
          >
            Request New Reset Link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50 px-4 py-12">
      <div className="bg-white rounded-3xl shadow-xl border border-stone-200 p-8 sm:p-10 max-w-md w-full">

        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl">🔑</span>
          </div>
          <h1 className="font-serif text-2xl font-light text-stone-900">Set New Password</h1>
          <p className="text-stone-400 text-sm mt-1">Choose a strong password for your account.</p>
        </div>

        {done ? (
          <div className="text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-green-50 border border-green-200 flex items-center justify-center mx-auto">
              <span className="text-2xl text-green-600">✓</span>
            </div>
            <p className="text-stone-700 font-medium text-sm">Your password has been updated successfully!</p>
            <p className="text-stone-400 text-xs">Redirecting you to login in a few moments…</p>
            <button
              onClick={() => router.push('/login')}
              className="w-full bg-stone-900 text-amber-400 font-semibold py-3 rounded-xl text-sm hover:bg-amber-400 hover:text-stone-900 transition-all"
            >
              Sign In Now →
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMessage && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs leading-relaxed">
                {errorMessage}
                <div className="mt-2">
                  <Link href="/forgot-password" className="underline font-semibold hover:text-red-800">
                    Click here to request a fresh reset link →
                  </Link>
                </div>
              </div>
            )}

            <div>
              <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">New Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-400 transition"
              />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Confirm Password</label>
              <input
                type="password"
                required
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                placeholder="Repeat your password"
                className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-400 transition"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-stone-900 text-amber-400 font-semibold py-3 rounded-xl text-sm hover:bg-amber-400 hover:text-stone-900 transition-all disabled:opacity-40 mt-2"
            >
              {submitting ? 'Updating…' : 'Update Password'}
            </button>
          </form>
        )}

      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <div className="text-stone-400 text-sm animate-pulse">Loading…</div>
      </div>
    }>
      <ResetPasswordContent />
    </Suspense>
  );
}
