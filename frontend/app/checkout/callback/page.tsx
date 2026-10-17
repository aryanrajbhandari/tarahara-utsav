'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { paymentsApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores';

function CallbackContent() {
  const sp = useSearchParams();
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();

  const status = sp.get('status');
  const txnId = sp.get('TXNID') || sp.get('txn_id') || sp.get('txnid');
  const refId = sp.get('reference_id') || sp.get('ref_id');
  const type = sp.get('type') || sp.get('reference_type') || 'order';

  const isPreConfirmed = status === 'cod' || status === 'success';
  const [loading, setLoading] = useState(!isPreConfirmed);
  const [success, setSuccess] = useState(isPreConfirmed);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resolvedRefId, setResolvedRefId] = useState<string | null>(refId);
  const [resolvedType, setResolvedType] = useState<string>(type);

  useEffect(() => {
    toast.dismiss();

    if (isPreConfirmed) {
      setLoading(false);
      setSuccess(true);
      return;
    }

    const statusLower = status?.toLowerCase();
    if (statusLower && ['cancel', 'cancelled', 'failure', 'failed', 'error'].includes(statusLower)) {
      setLoading(false);
      setErrorMsg('Payment was cancelled or closed on the gateway. No funds were debited.');
      return;
    }

    if (!txnId) {
      setLoading(false);
      setErrorMsg('Payment was cancelled or closed before completion.');
      return;
    }

    async function verify(retryCount = 0) {
      try {
        const res = await paymentsApi.verifyConnectIPS({
          txn_id: txnId as string,
          reference_id: refId || undefined,
          reference_type: type || undefined,
        });
        if (res.data?.reference_id) setResolvedRefId(res.data.reference_id);
        if (res.data?.reference_type) setResolvedType(res.data.reference_type);
        setSuccess(true);
        setLoading(false);
      } catch (e: any) {
        if (e?.response?.status === 409 && retryCount < 2) {
          setTimeout(() => verify(retryCount + 1), 2000);
          return;
        }
        const detail = e?.response?.data?.detail;
        setErrorMsg(typeof detail === 'string' ? detail : 'Payment verification could not be completed');
        setLoading(false);
      }
    }

    verify();
  }, [status, txnId, refId, type]);

  return (
    <div className="min-h-screen bg-stone-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-xl text-center"
      >
        {loading ? (
          <div className="py-12 space-y-4">
            <div className="w-12 h-12 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <h2 className="font-serif text-xl text-stone-800">Verifying Payment…</h2>
            <p className="text-sm text-stone-500">Communicating with payment gateway to confirm your transaction.</p>
          </div>
        ) : success ? (
          <div className="py-6 space-y-5">
            <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto text-3xl">
              ✓
            </div>
            <div>
              <h2 className="font-serif text-2xl font-light text-stone-900">
                {status === 'cod' ? 'Order Confirmed!' : 'Payment Successful!'}
              </h2>
              <p className="text-sm text-stone-500 mt-1">
                {status === 'cod'
                  ? 'Your order has been placed with Cash on Delivery / Pay on Arrival.'
                  : resolvedType === 'vote'
                  ? 'Your payment was confirmed via ConnectIPS and your official vote(s) have been tallied!'
                  : resolvedType === 'ticket'
                  ? 'Your payment was confirmed via ConnectIPS and your event pass is ready!'
                  : 'Your payment has been verified and your booking/order is confirmed.'}
              </p>
            </div>

            <div className="bg-stone-50 rounded-2xl p-4 text-xs font-mono text-stone-600 border border-stone-200 text-left space-y-1">
              {resolvedRefId && <p><span className="text-stone-400 font-sans">Reference:</span> #{String(resolvedRefId).slice(0, 12)}…</p>}
              {txnId && <p><span className="text-stone-400 font-sans">Transaction:</span> {txnId}</p>}
              <p>
                <span className="text-stone-400 font-sans">Status:</span>{' '}
                <span className="text-green-600 font-bold">
                  {status === 'cod' ? 'CONFIRMED (PAY ON ARRIVAL)' : 'COMPLETED'}
                </span>
              </p>
            </div>

            <div className="pt-2 space-y-2.5">
              {resolvedType === 'vote' && (
                <Link
                  href="/voting"
                  className="block w-full bg-stone-900 text-amber-400 font-semibold py-3.5 rounded-xl hover:bg-amber-400 hover:text-stone-900 transition-all text-sm"
                >
                  🗳️ View Voting Ballot &amp; Leaderboard
                </Link>
              )}
              {resolvedType === 'ticket' && (
                <Link
                  href={resolvedRefId ? `/tickets/pass/${resolvedRefId}` : '/account/tickets'}
                  className="block w-full bg-stone-900 text-amber-400 font-semibold py-3.5 rounded-xl hover:bg-amber-400 hover:text-stone-900 transition-all text-sm"
                >
                  🎟️ View & Download Your Digital Pass
                </Link>
              )}
              {resolvedType === 'booking' && (
                <Link
                  href="/account/bookings"
                  className="block w-full bg-stone-900 text-amber-400 font-semibold py-3.5 rounded-xl hover:bg-amber-400 hover:text-stone-900 transition-all text-sm"
                >
                  🏨 View My Bookings
                </Link>
              )}
              {resolvedType === 'order' && (
                <Link
                  href="/account/orders"
                  className="block w-full bg-stone-900 text-amber-400 font-semibold py-3.5 rounded-xl hover:bg-amber-400 hover:text-stone-900 transition-all text-sm"
                >
                  📦 View My Orders
                </Link>
              )}
              <Link
                href="/"
                className="block w-full border border-stone-200 text-stone-600 font-medium py-3 rounded-xl hover:bg-stone-50 transition-all text-sm"
              >
                Return to Home
              </Link>
            </div>
          </div>
        ) : (
          <div className="py-6 space-y-5">
            <div className={`w-16 h-16 ${status === 'cancel' || status === 'cancelled' || status === 'failure' || !txnId ? 'bg-amber-100 text-amber-600' : 'bg-red-100 text-red-600'} rounded-full flex items-center justify-center mx-auto text-3xl`}>
              {status === 'cancel' || status === 'cancelled' || status === 'failure' || !txnId ? '↺' : '✕'}
            </div>
            <div>
              <h2 className="font-serif text-2xl font-light text-stone-900">
                {status === 'cancel' || status === 'cancelled' || status === 'failure' || !txnId ? 'Payment Cancelled' : 'Payment Verification Failed'}
              </h2>
              <p className="text-sm text-stone-500 mt-1">{errorMsg || 'We could not verify this transaction with the payment gateway.'}</p>
            </div>

            <div className="pt-2 space-y-2.5">
              <Link
                href="/checkout"
                className="block w-full bg-stone-900 text-amber-400 font-semibold py-3.5 rounded-xl hover:bg-amber-400 hover:text-stone-900 transition-all text-sm"
              >
                Try Checkout Again
              </Link>
              <Link
                href="/"
                className="block w-full border border-stone-200 text-stone-600 font-medium py-3 rounded-xl hover:bg-stone-50 transition-all text-sm"
              >
                Return to Home
              </Link>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

export default function PaymentCallbackPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <div className="animate-pulse text-stone-400">Verifying Payment...</div>
      </div>
    }>
      <CallbackContent />
    </Suspense>
  );
}
