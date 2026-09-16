'use client';

import { useEffect, useState, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Suspense } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { authApi } from '@/lib/api';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const rawToken = searchParams.get('token');
  const token = rawToken ? rawToken.trim() : '';

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const [resendEmail, setResendEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [resendSent, setResendSent] = useState(false);
  const hasRequestedRef = useRef(false);

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('No verification token was found in the link. Please check your email and open the link again.');
      return;
    }

    if (hasRequestedRef.current) return;
    hasRequestedRef.current = true;

    const verify = async () => {
      try {
        const res = await authApi.verifyEmail(token);
        if (res.status === 200) {
          setStatus('success');
          setMessage(res.data.message || 'Your email has been verified successfully!');
        } else {
          setStatus('error');
          setMessage(res.data.detail || 'This verification link is invalid or has expired.');
        }
      } catch (e: any) {
        setStatus('error');
        setMessage(
          e?.response?.data?.detail ||
          'This verification link is invalid, already used, or a newer link was requested.'
        );
      }
    };

    verify();
  }, [token]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resendEmail.trim()) return toast.error('Please enter your email address.');
    setResending(true);
    try {
      await authApi.resendVerification(resendEmail.trim());
      setResendSent(true);
      toast.success('New verification link sent to your email!');
    } catch {
      setResendSent(true);
      toast.success('If an unverified account exists, a link was sent.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50 px-4 py-12">
      <div className="bg-white rounded-3xl shadow-xl border border-stone-200 p-8 sm:p-10 max-w-md w-full text-center">

        {status === 'loading' && (
          <>
            <div className="w-16 h-16 rounded-full bg-stone-100 flex items-center justify-center mx-auto mb-6 animate-pulse">
              <span className="text-2xl">⏳</span>
            </div>
            <h1 className="font-serif text-2xl font-light text-stone-900 mb-2">Verifying your email…</h1>
            <p className="text-stone-400 text-sm">Please wait a moment while we confirm your account.</p>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="w-16 h-16 rounded-full bg-green-50 border border-green-200 flex items-center justify-center mx-auto mb-6">
              <span className="text-3xl text-green-600">✓</span>
            </div>
            <h1 className="font-serif text-2xl font-light text-stone-900 mb-2">Email Verified!</h1>
            <p className="text-stone-600 text-sm mb-6 leading-relaxed">{message}</p>
            <button
              onClick={() => router.push('/login')}
              className="w-full bg-stone-900 text-amber-400 font-semibold py-3 px-6 rounded-xl text-sm hover:bg-amber-400 hover:text-stone-900 transition-all shadow-sm"
            >
              Sign In to Your Account →
            </button>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="w-16 h-16 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto mb-6">
              <span className="text-3xl text-amber-600">ℹ</span>
            </div>
            <h1 className="font-serif text-2xl font-light text-stone-900 mb-2">Verification Notice</h1>
            <p className="text-stone-500 text-sm mb-6 leading-relaxed">{message}</p>

            <div className="space-y-3 mb-6">
              <button
                onClick={() => router.push('/login')}
                className="w-full bg-stone-900 text-amber-400 font-semibold py-3 px-6 rounded-xl text-sm hover:bg-amber-400 hover:text-stone-900 transition-all shadow-sm"
              >
                Go to Sign In
              </button>
            </div>

            {/* Resend Verification section */}
            <div className="pt-6 border-t border-stone-100 text-left">
              <p className="text-xs font-semibold text-stone-700 uppercase tracking-wide mb-2">
                Need a new verification link?
              </p>
              {resendSent ? (
                <p className="text-xs text-green-600 bg-green-50 p-3 rounded-xl border border-green-200">
                  ✓ If your account is registered, a new link has been sent to your inbox.
                </p>
              ) : (
                <form onSubmit={handleResend} className="space-y-2">
                  <input
                    type="email"
                    required
                    value={resendEmail}
                    onChange={(e) => setResendEmail(e.target.value)}
                    placeholder="Enter your registered email"
                    className="w-full border border-stone-200 rounded-xl px-3.5 py-2 text-xs outline-none focus:border-amber-400 transition"
                  />
                  <button
                    type="submit"
                    disabled={resending}
                    className="w-full border border-stone-300 text-stone-700 font-semibold py-2 rounded-xl text-xs hover:bg-stone-50 transition disabled:opacity-50"
                  >
                    {resending ? 'Sending link…' : 'Resend Verification Email'}
                  </button>
                </form>
              )}
            </div>

            <p className="text-stone-400 text-xs mt-4">
              Don't have an account yet?{' '}
              <Link href="/register" className="text-amber-600 font-medium hover:underline">
                Register here
              </Link>
            </p>
          </>
        )}

      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <div className="text-stone-400 text-sm animate-pulse">Loading verification…</div>
      </div>
    }>
      <VerifyEmailContent />
    </Suspense>
  );
}
