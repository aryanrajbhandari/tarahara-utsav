'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { authApi } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email,   setEmail]   = useState('');
  const [sent,    setSent]    = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.forgotPassword(email);
      setSent(true);
    } catch {
      // Always show success to prevent email enumeration
      setSent(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-stone-900 flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl"
      >
        {sent ? (
          <div className="text-center">
            <div className="text-5xl mb-4">📬</div>
            <h1 className="font-serif text-2xl font-light mb-2">Check your email</h1>
            <p className="text-stone-500 text-sm mb-4 leading-relaxed">
              If <strong>{email}</strong> is registered, you'll receive a password reset link shortly.
            </p>
            <div className="bg-amber-50 border border-amber-200/80 rounded-2xl p-3.5 mb-6 text-left">
              <p className="text-[11px] text-amber-800 leading-relaxed">
                💡 <strong>Tip:</strong> The reset link is valid for 2 hours. If you requested the email multiple times, please make sure to click the link in the <strong>most recent email</strong>.
              </p>
            </div>
            <Link href="/login"
              className="block w-full bg-stone-900 text-amber-400 font-semibold py-3 rounded-xl text-center border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all">
              Back to sign in
            </Link>
          </div>
        ) : (
          <>
            <div className="text-center mb-8">
              <h1 className="font-serif text-3xl font-light mb-1">Forgot password?</h1>
              <p className="text-sm text-stone-500">Enter your email and we'll send a reset link</p>
            </div>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1.5">
                  Email address
                </label>
                <input
                  type="email" required value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition"
                />
              </div>
              <button type="submit" disabled={loading}
                className="w-full bg-stone-900 text-amber-400 font-semibold py-3.5 rounded-xl border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all disabled:opacity-50">
                {loading ? 'Sending…' : 'Send reset link'}
              </button>
            </form>
            <p className="text-center text-sm text-stone-500 mt-6">
              Remembered it?{' '}
              <Link href="/login" className="text-amber-600 font-medium hover:underline">Sign in</Link>
            </p>
          </>
        )}
      </motion.div>
    </div>
  );
}
