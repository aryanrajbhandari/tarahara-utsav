'use client';

import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Suspense } from 'react';

function PendingApprovalContent() {
  const searchParams = useSearchParams();
  const email = searchParams.get('email') ?? '';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-white rounded-3xl p-8 sm:p-10 w-full max-w-md shadow-2xl text-center space-y-6"
    >
      {/* Verification Icon / Animation */}
      <div className="w-20 h-20 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto relative">
        <span className="text-4xl">📄</span>
        <span className="absolute -bottom-1 -right-1 text-xl animate-bounce">⏳</span>
      </div>

      <div className="space-y-2">
        <h1 className="font-serif text-2xl sm:text-3xl font-light text-stone-900">
          Account Under Review
        </h1>
        <p className="text-stone-500 text-sm leading-relaxed">
          Your Party Palace &amp; Venue Owner registration is currently pending validation by the Super Admin.
        </p>
      </div>

      {email && (
        <div className="bg-stone-50 border border-stone-100 rounded-2xl p-3 text-xs text-stone-600 font-medium">
          Checking registration for:<br />
          <span className="text-stone-900 font-semibold">{email}</span>
        </div>
      )}

      <div className="bg-amber-50/50 border border-amber-200/50 rounded-2xl p-4 text-left text-xs text-amber-800 leading-relaxed space-y-2">
        <p className="font-bold uppercase tracking-wider text-[10px] text-amber-700">What we are verifying:</p>
        <ul className="list-disc list-inside space-y-1">
          <li>Scanned PAN Certificate Photo</li>
          <li>Scanned Nagarikta (Citizenship) / NID Photo</li>
          <li>Vendor eligibility status</li>
        </ul>
        <p className="pt-1 text-[11px]">
          You will receive a confirmation email once the administrator has reviewed and approved your application.
        </p>
      </div>

      <div className="space-y-3 pt-2">
        <Link
          href="/login"
          className="block w-full bg-stone-900 text-amber-400 font-semibold py-3 rounded-xl text-center text-sm border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all shadow-sm"
        >
          Back to Sign In
        </Link>
        <Link
          href="/"
          className="block w-full bg-stone-50 text-stone-600 hover:bg-stone-100 font-semibold py-3 rounded-xl text-center text-sm transition-all"
        >
          Return to Homepage
        </Link>
      </div>
    </motion.div>
  );
}

export default function PendingApprovalPage() {
  return (
    <div className="min-h-screen bg-stone-900 flex items-center justify-center px-4 py-12">
      <Suspense fallback={
        <div className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl text-center">
          <div className="animate-pulse space-y-4">
            <div className="w-20 h-20 bg-stone-100 rounded-full mx-auto" />
            <div className="h-6 bg-stone-100 rounded w-2/3 mx-auto" />
            <div className="h-4 bg-stone-100 rounded w-5/6 mx-auto" />
          </div>
        </div>
      }>
        <PendingApprovalContent />
      </Suspense>
    </div>
  );
}
