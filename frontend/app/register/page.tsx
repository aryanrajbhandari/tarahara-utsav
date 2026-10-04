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
        timeout: 60_000,
      });

      if (!response.data?.url) throw new Error('Upload failed');

      f(fieldName, response.data.url);
      toast.success('Document photo uploaded successfully.');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to upload document photo.');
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

    const isOwner = form.role === 'palace_owner' || form.role === 'hotel_owner';
    if (isOwner) {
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
        pan_doc_url: isOwner ? form.pan_doc_url : undefined,
        nagarikta_doc_url: isOwner ? form.nagarikta_doc_url : undefined,
      });
      setDone(true);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail ?? 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0E0F12] flex items-center justify-center px-6 py-28 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_20%,rgba(197,160,89,0.08)_0%,transparent_70%)] pointer-events-none" />

      <AnimatePresence mode="wait">
        {done ? (
          <motion.div
            key="done"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-[#FAF8F5] border border-[#E6E1D8] rounded-[2px] p-8 sm:p-12 w-full max-w-md shadow-2xl text-center relative z-10"
          >
            <div className="w-16 h-16 rounded-[2px] bg-white border border-[#E6E1D8] flex items-center justify-center mx-auto mb-6">
              <span className="text-3xl">📬</span>
            </div>
            <span className="text-[10px] uppercase tracking-[0.25em] font-semibold text-[#8A1F2D] block mb-2">
              Verification Required
            </span>
            <h1 className="font-serif text-3xl font-light text-[#181716] mb-2">Check Your Inbox</h1>
            <p className="text-stone-500 text-xs leading-relaxed mb-2 font-light">
              We have dispatched a verification credential to
            </p>
            <p className="font-serif text-sm font-semibold text-[#181716] mb-6">{form.email}</p>

            <div className="bg-white border border-[#E6E1D8] rounded-[2px] p-4 text-left mb-6 text-xs text-stone-600 font-light leading-relaxed">
              <p>
                1. Open the letter sent from <strong>Krazy Nepal</strong>.<br />
                2. Select <strong>"Verify My Email Address"</strong>.<br />
                3. {form.role === 'hotel_owner'
                  ? 'Awaits executive approval by Super Admin before owner activation.'
                  : 'Return to sign in to your guest portal.'}
              </p>
            </div>

            <Link
              href="/login"
              className="w-full btn-resort-primary py-3.5 text-xs text-center block"
            >
              Proceed to Sign In →
            </Link>
          </motion.div>
        ) : (
          <motion.div
            key="form"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-[#FAF8F5] border border-[#E6E1D8] rounded-[2px] p-8 sm:p-12 w-full max-w-md shadow-2xl relative z-10"
          >
            <div className="text-center mb-8">
              <span className="text-[10px] uppercase tracking-[0.25em] font-medium text-[#A07840] block mb-2">
                Privilege Registration
              </span>
              <h1 className="font-serif text-3xl font-light text-[#181716] mb-2">
                Create Account
              </h1>
              <p className="text-xs text-stone-500 font-light">
                Join Krazy Nepal for private rates, invitations &amp; passes.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {[
                  ['first_name', 'First Name'],
                  ['last_name', 'Last Name'],
                ].map(([k, lbl]) => (
                  <div key={k}>
                    <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] mb-1.5">
                      {lbl}
                    </label>
                    <input
                      required
                      value={(form as any)[k]}
                      onChange={(e) => f(k, e.target.value)}
                      className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] bg-white"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => f('email', e.target.value)}
                  placeholder="guest@example.com"
                  className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] bg-white"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] mb-1.5">
                  Membership Category
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => f('role', 'customer')}
                    className={`py-2 text-xs uppercase tracking-wider font-semibold rounded-[2px] border transition-all ${
                      form.role === 'customer'
                        ? 'bg-[#0E0F12] border-[#0E0F12] text-[#C5A059]'
                        : 'border-[#E6E1D8] bg-white text-stone-600 hover:border-stone-400'
                    }`}
                  >
                    Guest / Client
                  </button>
                  <button
                    type="button"
                    onClick={() => f('role', 'palace_owner')}
                    className={`py-2 text-xs uppercase tracking-wider font-semibold rounded-[2px] border transition-all ${
                      form.role === 'palace_owner' || form.role === 'hotel_owner'
                        ? 'bg-[#0E0F12] border-[#0E0F12] text-[#C5A059]'
                        : 'border-[#E6E1D8] bg-white text-stone-600 hover:border-stone-400'
                    }`}
                  >
                    Palace Owner
                  </button>
                </div>
              </div>

              {(form.role === 'palace_owner' || form.role === 'hotel_owner') && (
                <div className="space-y-4 pt-3 border-t border-[#E6E1D8]">
                  <p className="text-xs text-[#8A1F2D] bg-[#8A1F2D]/5 border border-[#8A1F2D]/20 rounded-[2px] p-3 leading-relaxed">
                    📄 Please upload verified photos of your official <strong>PAN certificate</strong> and <strong>Nagarikta / NID</strong>.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-stone-500 mb-1">
                        PAN Document
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handlePhotoUpload(e, 'pan_doc_url')}
                        className="hidden"
                        id="pan-upload"
                      />
                      <label
                        htmlFor="pan-upload"
                        className="cursor-pointer border border-dashed border-[#E6E1D8] hover:border-[#C5A059] text-stone-500 text-xs rounded-[2px] bg-white flex flex-col items-center justify-center p-3 text-center"
                      >
                        {uploading.pan_doc_url ? (
                          <span className="text-[#A07840] animate-pulse">Uploading…</span>
                        ) : form.pan_doc_url ? (
                          <img src={form.pan_doc_url} alt="PAN preview" className="w-full h-16 object-cover" />
                        ) : (
                          <><span>📤</span><span className="text-[10px] uppercase font-semibold mt-1">Upload PAN</span></>
                        )}
                      </label>
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-stone-500 mb-1">
                        Nagarikta / NID
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handlePhotoUpload(e, 'nagarikta_doc_url')}
                        className="hidden"
                        id="nid-upload"
                      />
                      <label
                        htmlFor="nid-upload"
                        className="cursor-pointer border border-dashed border-[#E6E1D8] hover:border-[#C5A059] text-stone-500 text-xs rounded-[2px] bg-white flex flex-col items-center justify-center p-3 text-center"
                      >
                        {uploading.nagarikta_doc_url ? (
                          <span className="text-[#A07840] animate-pulse">Uploading…</span>
                        ) : form.nagarikta_doc_url ? (
                          <img src={form.nagarikta_doc_url} alt="Nagarikta preview" className="w-full h-16 object-cover" />
                        ) : (
                          <><span>📤</span><span className="text-[10px] uppercase font-semibold mt-1">Upload NID</span></>
                        )}
                      </label>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => f('password', e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] bg-white"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  required
                  value={form.confirm}
                  onChange={(e) => f('confirm', e.target.value)}
                  placeholder="Repeat password"
                  className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={loading || isUploading}
                className="w-full btn-resort-primary py-3.5 text-xs text-center disabled:opacity-50 mt-2"
              >
                {loading ? 'Creating Account…' : 'Register Account →'}
              </button>
            </form>

            <p className="text-center text-xs text-stone-500 font-light mt-8 pt-6 border-t border-[#E6E1D8]">
              Already an enrolled member?{' '}
              <Link href="/login" className="text-[#8A1F2D] font-medium hover:underline">
                Sign in
              </Link>
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
