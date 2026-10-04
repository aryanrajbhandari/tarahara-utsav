'use client';

import { useEffect, useState } from 'react';
import { adminApi } from '@/lib/api';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';

export default function AdminUsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchUsers = async () => {
    try {
      const res = await adminApi.listUsers({ limit: 100 });
      setUsers(res.data.data ?? []);
    } catch (err) {
      toast.error('Failed to load users list.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleToggleActive = async (user: any) => {
    const userId = user.id ?? user._id;
    setUpdatingId(userId);
    const nextVal = !user.is_active;
    try {
      await adminApi.updateUser(userId, { is_active: nextVal });
      setUsers((prev) =>
        prev.map((u) => ((u.id ?? u._id) === userId ? { ...u, is_active: nextVal } : u))
      );
      toast.success(`User ${nextVal ? 'activated' : 'deactivated'} successfully.`);
    } catch (err) {
      toast.error('Failed to update user status.');
      console.error(err);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleApproval = async (user: any, approved: boolean) => {
    const userId = user.id ?? user._id;
    setUpdatingId(userId);
    try {
      await adminApi.updateUser(userId, { is_approved: approved });
      setUsers((prev) =>
        prev.map((u) => ((u.id ?? u._id) === userId ? { ...u, is_approved: approved } : u))
      );
      if (selectedUser && (selectedUser.id ?? selectedUser._id) === userId) {
        setSelectedUser((prev: any) => ({ ...prev, is_approved: approved }));
      }
      toast.success(`Venue / Palace Owner account ${approved ? 'approved' : 'approval revoked'}.`);
    } catch (err) {
      toast.error('Failed to update approval status.');
      console.error(err);
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) {
    return (
      <div className="p-7 space-y-5">
        <div className="animate-pulse bg-white rounded-2xl h-64 border border-stone-200" />
      </div>
    );
  }

  return (
    <div className="p-7 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="font-serif text-3xl font-light text-stone-900">User Management</h1>
          <p className="text-stone-400 text-xs mt-1">Moderate registered customers and party palace owners</p>
        </div>
      </div>

      <div className="bg-white border border-stone-200 rounded-3xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left text-stone-600">
            <thead className="bg-stone-50 border-b border-stone-100 text-stone-400 uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="px-6 py-4">Name & Email</th>
                <th className="px-6 py-4">Role</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Verification Docs</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {users.map((u) => {
                const userId = u.id ?? u._id;
                const isOwner = u.role === 'palace_owner' || u.role === 'hotel_owner';
                return (
                  <tr key={userId} className="hover:bg-stone-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-medium text-stone-900">
                        {u.first_name} {u.last_name}
                      </div>
                      <div className="text-xs text-stone-400">{u.email}</div>
                      {u.phone && <div className="text-[11px] text-stone-400 mt-0.5">📞 {u.phone}</div>}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                        u.role === 'admin'
                          ? 'bg-red-50 text-red-600 border border-red-100'
                          : isOwner
                          ? 'bg-amber-50 text-amber-700 border border-amber-100'
                          : 'bg-stone-100 text-stone-600 border border-stone-200'
                      }`}>
                        {isOwner ? 'Palace Owner' : u.role}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                          u.is_active ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-stone-100 text-stone-500 border border-stone-200'
                        }`}>
                          {u.is_active ? 'Active' : 'Inactive'}
                        </span>
                        {isOwner && (
                          <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                            u.is_approved ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-rose-50 text-rose-700 border border-rose-100'
                          }`}>
                            {u.is_approved ? 'Approved' : 'Pending Approval'}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs">
                      {isOwner ? (
                        u.pan_doc_url || u.nagarikta_doc_url ? (
                          <button
                            onClick={() => setSelectedUser(u)}
                            className="bg-stone-900 hover:bg-stone-800 text-white font-semibold text-xs px-3 py-1.5 rounded-lg transition-all"
                          >
                            🔎 View Documents
                          </button>
                        ) : (
                          <span className="text-stone-400 italic">No files uploaded</span>
                        )
                      ) : (
                        <span className="text-stone-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        {isOwner && !u.is_approved && (
                          <button
                            onClick={() => handleToggleApproval(u, true)}
                            disabled={updatingId === userId}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs px-3 py-1.5 rounded-lg transition-all disabled:opacity-50"
                          >
                            Approve
                          </button>
                        )}
                        <button
                          onClick={() => handleToggleActive(u)}
                          disabled={updatingId === userId || u.role === 'admin'}
                          className={`font-semibold text-xs px-3 py-1.5 rounded-lg transition-all disabled:opacity-50 ${
                            u.is_active
                              ? 'bg-stone-100 hover:bg-stone-200 text-stone-600'
                              : 'bg-amber-400 hover:bg-amber-300 text-stone-900'
                          }`}
                        >
                          {u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {users.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-stone-400">
                    No users registered on the platform.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Review Documents Overlay Modal */}
      <AnimatePresence>
        {selectedUser && (
          <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl border border-stone-200/50 p-4 sm:p-6 space-y-6"
            >
              <div className="flex justify-between items-start border-b border-stone-100 pb-4">
                <div>
                  <h2 className="font-serif text-xl sm:text-2xl font-light text-stone-900">
                    Review Verification Documents
                  </h2>
                  <p className="text-stone-500 text-xs mt-1">
                    Registered Owner: <strong>{selectedUser.first_name} {selectedUser.last_name}</strong> ({selectedUser.email})
                  </p>
                </div>
                <button
                  onClick={() => setSelectedUser(null)}
                  className="text-stone-400 hover:text-stone-600 text-lg font-bold"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* PAN Certificate */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                    PAN Certificate Scanned Photo
                  </h3>
                  {selectedUser.pan_doc_url ? (
                    <div className="border border-stone-200 rounded-2xl overflow-hidden bg-stone-50 flex items-center justify-center min-h-[300px]">
                      <a href={selectedUser.pan_doc_url} target="_blank" rel="noreferrer" className="block w-full">
                        <img
                          src={selectedUser.pan_doc_url}
                          alt="PAN Document Scanned Copy"
                          className="w-full max-h-[400px] object-contain mx-auto"
                        />
                      </a>
                    </div>
                  ) : (
                    <div className="border border-stone-200 border-dashed rounded-2xl p-10 text-center text-stone-400 bg-stone-50">
                      No PAN photo uploaded
                    </div>
                  )}
                </div>

                {/* Nagarikta / National ID */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                    Nagarikta (Citizenship) Scanned Photo
                  </h3>
                  {selectedUser.nagarikta_doc_url ? (
                    <div className="border border-stone-200 rounded-2xl overflow-hidden bg-stone-50 flex items-center justify-center min-h-[300px]">
                      <a href={selectedUser.nagarikta_doc_url} target="_blank" rel="noreferrer" className="block w-full">
                        <img
                          src={selectedUser.nagarikta_doc_url}
                          alt="Nagarikta Document Scanned Copy"
                          className="w-full max-h-[400px] object-contain mx-auto"
                        />
                      </a>
                    </div>
                  ) : (
                    <div className="border border-stone-200 border-dashed rounded-2xl p-10 text-center text-stone-400 bg-stone-50">
                      No Nagarikta photo uploaded
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center border-t border-stone-100 pt-5 gap-4">
                <div className="flex items-center">
                  <span className="text-xs text-stone-400 mr-2">Status:</span>
                  <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                    selectedUser.is_approved ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-rose-50 text-rose-700 border border-rose-100'
                  }`}>
                    {selectedUser.is_approved ? 'Approved' : 'Pending Approval'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 sm:justify-end">
                  {selectedUser.is_approved ? (
                    <button
                      onClick={() => handleToggleApproval(selectedUser, false)}
                      disabled={updatingId === (selectedUser.id ?? selectedUser._id)}
                      className="bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs px-4 py-2 rounded-xl transition-all"
                    >
                      Revoke Approval / Deactivate
                    </button>
                  ) : (
                    <button
                      onClick={() => handleToggleApproval(selectedUser, true)}
                      disabled={updatingId === (selectedUser.id ?? selectedUser._id)}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs px-4 py-2 rounded-xl transition-all"
                    >
                      Approve Account
                    </button>
                  )}
                  <button
                    onClick={() => setSelectedUser(null)}
                    className="bg-stone-100 hover:bg-stone-200 text-stone-600 font-semibold text-xs px-4 py-2 rounded-xl transition-all"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
