'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { authApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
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
      toast.success('Welcome back to Krazy Nepal!');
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
    <div className="min-h-screen bg-[#0E0F12] flex items-center justify-center px-6 py-28 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_20%,rgba(197,160,89,0.08)_0%,transparent_70%)] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="bg-[#FAF8F5] border border-[#E6E1D8] p-8 sm:p-12 w-full max-w-md shadow-2xl rounded-[2px] relative z-10"
      >
        <div className="text-center mb-8">
          <span className="text-[10px] uppercase tracking-[0.25em] font-medium text-[#A07840] block mb-2">
            Privilege Access
          </span>
          <h1 className="font-serif text-3xl font-light text-[#181716] mb-2">
            Guest Sign In
          </h1>
          <p className="text-xs text-stone-500 font-light leading-relaxed">
            Access your confirmed venue reservations, digital passes, and boutique privileges.
          </p>
        </div>

        {unverified && (
          <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-[2px] text-xs">
            <p className="font-semibold text-amber-900 mb-1">📬 Email Verification Required</p>
            <p className="text-amber-800 leading-relaxed mb-3">
              Please inspect your inbox for the verification link sent to <strong>{email}</strong>.
            </p>
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="text-[10px] font-semibold uppercase tracking-wider bg-[#0E0F12] text-[#C5A059] px-3 py-1.5 rounded-[1px] hover:bg-[#8A1F2D] hover:text-white transition-colors"
            >
              {resending ? 'Sending…' : 'Resend Verification Link →'}
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-[#E6E1D8] rounded-[2px] px-4 py-3 text-xs text-[#181716] outline-none focus:border-[#C5A059] bg-white transition"
              placeholder="guest@example.com"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64]">
                Password
              </label>
              <Link href="/forgot-password" className="text-[10px] text-[#8A1F2D] hover:underline uppercase tracking-wider font-medium">
                Forgot?
              </Link>
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-[#E6E1D8] rounded-[2px] px-4 py-3 text-xs text-[#181716] outline-none focus:border-[#C5A059] bg-white transition"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-resort-primary py-3.5 text-xs text-center disabled:opacity-50"
          >
            {loading ? 'Authenticating…' : 'Sign In to Portal →'}
          </button>
        </form>

        <p className="text-center text-xs text-stone-500 font-light mt-8 pt-6 border-t border-[#E6E1D8]">
          New to Krazy Nepal?{' '}
          <Link href="/register" className="text-[#8A1F2D] font-medium hover:underline">
            Create an account
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
