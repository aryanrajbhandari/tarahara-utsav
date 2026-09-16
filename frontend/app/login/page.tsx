'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { authApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores';

export default function LoginPage() {
  const router     = useRouter();
  const { login }  = useAuthStore();
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [loading,  setLoading]  = useState(false);
  const [unverified, setUnverified] = useState(false);
  const [resending, setResending] = useState(false);

  async function handleResend() {
    if (!email) return toast.error('Please enter your email address first');
    setResending(true);
    try {
      await authApi.resendVerification(email);
      toast.success('A fresh verification link has been sent to your email.');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail ?? 'Failed to resend verification link');
    } finally {
      setResending(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setUnverified(false);
    try {
      const { data } = await authApi.login({ email, password });
      login(data.user, data.access_token, data.refresh_token);
      toast.success('Welcome back!');
      router.push(data.user.role === 'admin' ? '/admin' : '/');
    } catch (err: any) {
      const detail = err?.response?.data?.detail ?? '';
      if (detail.toLowerCase().includes('verif')) {
        setUnverified(true);
      } else if (detail.toLowerCase().includes('approval') || detail.toLowerCase().includes('pending')) {
        router.push(`/pending-approval?email=${encodeURIComponent(email)}`);
      } else {
        toast.error(detail || 'Invalid credentials');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-stone-900 flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl"
      >
        <div className="text-center mb-8">
          <p className="font-serif text-3xl font-light mb-1">Welcome back</p>
          <p className="text-sm text-stone-500">Sign in to your TaraHarAutsav account</p>
        </div>

        {unverified && (
          <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-2xl text-sm">
            <p className="font-semibold text-amber-800 mb-1">📬 Email not verified</p>
            <p className="text-amber-700 text-xs leading-relaxed mb-3">
              Please check your inbox for a verification link we sent to <strong>{email}</strong>.
              Check your spam folder if you can't find it.
            </p>
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="text-xs font-semibold bg-stone-900 text-amber-400 px-3 py-1.5 rounded-lg hover:bg-amber-400 hover:text-stone-900 transition-all disabled:opacity-50"
            >
              {resending ? 'Sending…' : 'Resend Verification Link →'}
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1.5">Email</label>
            <input
              type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1.5">Password</label>
            <input
              type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition"
              placeholder="••••••••"
            />
          </div>

          <div className="flex justify-end">
            <Link href="/forgot-password" className="text-xs text-amber-600 hover:underline">
              Forgot password?
            </Link>
          </div>

          <button
            type="submit" disabled={loading}
            className="w-full bg-stone-900 text-amber-400 font-semibold py-3.5 rounded-xl border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all disabled:opacity-50"
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="text-center text-sm text-stone-500 mt-6">
          No account?{' '}
          <Link href="/register" className="text-amber-600 font-medium hover:underline">
            Create one
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
