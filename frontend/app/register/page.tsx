'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import api, { authApi } from '@/lib/api';

export default function RegisterPage() {
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    confirm: '',
    role: 'customer',
    pan_doc_url: '',
    nagarikta_doc_url: '',
  });
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState<Record<string, boolean>>({});
  const [done, setDone] = useState(false);
  const f = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>, fieldName: string) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading((prev) => ({ ...prev, [fieldName]: true }));
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await api.post('/upload/public', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (!response.data?.url) throw new Error('Upload failed');

      f(fieldName, response.data.url);
      toast.success('Document photo uploaded successfully.');
    } catch (err) {
      toast.error('Failed to upload document photo.');
      console.error(err);
    } finally {
      setUploading((prev) => ({ ...prev, [fieldName]: false }));
    }
  };

  const isUploading = Object.values(uploading).some(Boolean);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.password !== form.confirm) return toast.error('Passwords do not match');
    if (form.password.length < 8) return toast.error('Password must be at least 8 characters');

    if (form.role === 'hotel_owner') {
      if (!form.pan_doc_url) return toast.error('Scanned PAN document photo is required');
      if (!form.nagarikta_doc_url) return toast.error('Scanned Nagarikta / NID document photo is required');
    }

    setLoading(true);
    try {
      await authApi.register({
        first_name: form.first_name,
        last_name: form.last_name,
        email: form.email,
        password: form.password,
        role: form.role,
        pan_doc_url: form.role === 'hotel_owner' ? form.pan_doc_url : undefined,
        nagarikta_doc_url: form.role === 'hotel_owner' ? form.nagarikta_doc_url : undefined,
      });
      setDone(true);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail ?? 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-stone-900 flex items-center justify-center px-4 py-12">
      <AnimatePresence mode="wait">
        {done ? (
          <motion.div
            key="done"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl p-10 w-full max-w-md shadow-2xl text-center"
          >
            <div className="w-20 h-20 rounded-full bg-amber-50 border-2 border-amber-200 flex items-center justify-center mx-auto mb-6">
              <span className="text-4xl">📬</span>
            </div>
            <h1 className="font-serif text-2xl font-light text-stone-900 mb-2">Check your inbox!</h1>
            <p className="text-stone-500 text-sm leading-relaxed mb-2">
              We sent a verification link to
            </p>
            <p className="font-semibold text-stone-900 text-sm mb-6">{form.email}</p>
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-left mb-6">
              <p className="text-amber-800 text-xs leading-relaxed">
                <span className="font-bold">Next steps:</span><br />
                1. Open the email from <strong>TaraHara Utsav</strong><br />
                2. Click the <strong>"Verify My Email Address"</strong> button<br />
                3. {form.role === 'hotel_owner' ? (
                  <strong>Wait for Super Admin approval before signing in.</strong>
                ) : (
                  'Come back here and sign in.'
                )}
              </p>
            </div>
            <p className="text-stone-400 text-xs mb-4">Can't find it? Check your spam/junk folder.</p>
            <Link
              href="/login"
              className="block w-full bg-stone-900 text-amber-400 font-semibold py-3 rounded-xl text-center text-sm border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all"
            >
              Go to Sign In
            </Link>
          </motion.div>
        ) : (
          <motion.div
            key="form"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-white rounded-3xl p-6 sm:p-8 w-full max-w-md shadow-2xl"
          >
            <div className="text-center mb-8">
              <p className="font-serif text-3xl font-light mb-1">Create account</p>
              <p className="text-sm text-stone-500">Join TaraHarAutsav today</p>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {[['first_name','First name'],['last_name','Last name']].map(([k, lbl]) => (
                  <div key={k}>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1.5">{lbl}</label>
                    <input required value={(form as any)[k]} onChange={(e) => f(k, e.target.value)}
                      className="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition" />
                  </div>
                ))}
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1.5">Email</label>
                <input type="email" required value={form.email} onChange={(e) => f('email', e.target.value)}
                  placeholder="you@example.com"
                  className="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition" />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1.5">Register as</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => f('role', 'customer')}
                    className={`py-2.5 text-xs font-semibold rounded-xl border transition-all ${
                      form.role === 'customer'
                        ? 'bg-stone-900 border-stone-900 text-amber-400 shadow-sm'
                        : 'border-stone-200 text-stone-500 hover:border-amber-400/40'
                    }`}
                  >
                    Customer
                  </button>
                  <button
                    type="button"
                    onClick={() => f('role', 'hotel_owner')}
                    className={`py-2.5 text-xs font-semibold rounded-xl border transition-all ${
                      form.role === 'hotel_owner'
                        ? 'bg-stone-900 border-stone-900 text-amber-400 shadow-sm'
                        : 'border-stone-200 text-stone-500 hover:border-amber-400/40'
                    }`}
                  >
                    Hotel Owner
                  </button>
                </div>
              </div>

              {form.role === 'hotel_owner' && (
                <div className="space-y-4 pt-3 border-t border-stone-100">
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    📄 Upload scanned photos of your <strong>PAN certificate</strong> and <strong>Nagarikta (Citizenship)</strong> for verification.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* PAN Document Photo */}
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1.5">PAN Document</label>
                      <input type="file" accept="image/*" onChange={(e) => handlePhotoUpload(e, 'pan_doc_url')} className="hidden" id="pan-upload" />
                      <label htmlFor="pan-upload" className="cursor-pointer border border-dashed border-stone-300 hover:border-amber-400 text-stone-500 text-xs font-semibold rounded-xl transition bg-stone-50 hover:bg-stone-100 flex flex-col items-center justify-center gap-1 py-4">
                        {uploading.pan_doc_url ? (
                          <span className="text-amber-500 animate-pulse">Uploading…</span>
                        ) : form.pan_doc_url ? (
                          <img src={form.pan_doc_url} alt="PAN preview" className="w-full h-16 object-cover rounded-lg" />
                        ) : (
                          <><span className="text-lg">📤</span><span>Upload PAN</span></>
                        )}
                      </label>
                    </div>
                    {/* Nagarikta / NID Document Photo */}
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1.5">Nagarikta / NID</label>
                      <input type="file" accept="image/*" onChange={(e) => handlePhotoUpload(e, 'nagarikta_doc_url')} className="hidden" id="nagarikta-upload" />
                      <label htmlFor="nagarikta-upload" className="cursor-pointer border border-dashed border-stone-300 hover:border-amber-400 text-stone-500 text-xs font-semibold rounded-xl transition bg-stone-50 hover:bg-stone-100 flex flex-col items-center justify-center gap-1 py-4">
                        {uploading.nagarikta_doc_url ? (
                          <span className="text-amber-500 animate-pulse">Uploading…</span>
                        ) : form.nagarikta_doc_url ? (
                          <img src={form.nagarikta_doc_url} alt="Nagarikta preview" className="w-full h-16 object-cover rounded-lg" />
                        ) : (
                          <><span className="text-lg">📤</span><span>Upload Nagarikta</span></>
                        )}
                      </label>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1.5">Password</label>
                <input type="password" required value={form.password} onChange={(e) => f('password', e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition" />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1.5">Confirm password</label>
                <input type="password" required value={form.confirm} onChange={(e) => f('confirm', e.target.value)}
                  placeholder="Repeat password"
                  className="w-full border border-stone-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition" />
              </div>
              <button type="submit" disabled={loading || isUploading}
                className="w-full bg-stone-900 text-amber-400 font-semibold py-3.5 rounded-xl border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all disabled:opacity-50 mt-2">
                {loading ? 'Creating account…' : 'Create account'}
              </button>
            </form>
            <p className="text-center text-sm text-stone-500 mt-6">
              Already have an account?{' '}
              <Link href="/login" className="text-amber-600 font-medium hover:underline">Sign in</Link>
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
