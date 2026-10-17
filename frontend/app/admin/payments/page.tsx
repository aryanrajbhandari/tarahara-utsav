'use client';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { paymentsApi } from '@/lib/api';

export default function AdminPaymentsPage() {
  const [data, setData]       = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchPayments = () => {
    setLoading(true);
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') ?? '' : '';
    fetch(`/api/v1/admin/payments?limit=50`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(d => setData(d.data ?? []))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  async function handleMarkPaid(id: string) {
    setProcessingId(id);
    try {
      await paymentsApi.markPaid(id);
      toast.success('Payment marked as completed');
      fetchPayments();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail ?? 'Failed to update payment status');
    } finally {
      setProcessingId(null);
    }
  }

  async function handleReconcile(id: string) {
    setProcessingId(id);
    try {
      const res = await paymentsApi.reconcile(id);
      toast.success(res?.data?.message ?? 'Payment status checked against ConnectIPS');
      fetchPayments();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail ?? 'Failed to reconcile payment status');
    } finally {
      setProcessingId(null);
    }
  }

  async function handleRefund(id: string) {
    if (!confirm('Are you sure you want to refund this payment? This will also cancel the linked booking, order, or ticket.')) return;
    setProcessingId(id);
    try {
      await paymentsApi.refund(id);
      toast.success('Payment refunded and resource cancelled');
      fetchPayments();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail ?? 'Failed to process refund');
    } finally {
      setProcessingId(null);
    }
  }

  return (
    <div className="p-7">
      <div className="flex justify-between items-center mb-6">
        <h1 className="font-serif text-3xl font-light capitalize">Payments</h1>
      </div>
      {loading ? (
        <div className="animate-pulse bg-white rounded-2xl h-64 border border-stone-200" />
      ) : data.length === 0 ? (
        <div className="text-center py-20 text-stone-400">
          <p className="text-3xl mb-3">📋</p>
          <p>No payments found</p>
        </div>
      ) : (
        <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>User</th>
                  <th>Gateway & Ref</th>
                  <th>Status</th>
                  <th>Amount</th>
                  <th>Date</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.map((row: any) => {
                  const paymentId = row.id ?? row._id ?? '';
                  const isProcessing = processingId === paymentId;

                  return (
                    <tr key={paymentId}>
                      <td className="font-mono text-xs text-stone-400">
                        {String(paymentId).slice(-8).toUpperCase()}
                      </td>
                      <td>
                        <div className="font-medium text-sm">
                          {row.first_name ? `${row.first_name} ${row.last_name || ''}` : row.email || 'Unknown User'}
                        </div>
                        {row.email && <span className="text-xs text-stone-400">{row.email}</span>}
                      </td>
                      <td>
                        <div className="font-medium text-sm uppercase">
                          {row.gateway || '—'}
                        </div>
                        <span className="text-xs text-stone-400 capitalize">
                          {row.reference_type} Ref: {String(row.reference_id).slice(-8)}
                        </span>
                      </td>
                      <td>
                        {row.status && (
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${
                            row.status === 'completed' ? 'bg-green-100 text-green-700' :
                            row.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                            row.status === 'verifying' ? 'bg-purple-100 text-purple-700' :
                            row.status === 'refunded' ? 'bg-blue-100 text-blue-700' :
                            'bg-red-100 text-red-700'
                          }`}>
                            {row.status}
                          </span>
                        )}
                      </td>
                      <td className="font-semibold text-sm">
                        {row.currency || 'NPR'} {row.amount != null ? Number(row.amount).toFixed(2) : '0.00'}
                      </td>
                      <td className="text-stone-400 text-xs">
                        {row.created_at ? new Date(row.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {row.status === 'pending' && row.gateway === 'connectips' && (
                            <button
                              onClick={() => handleReconcile(paymentId)}
                              disabled={isProcessing}
                              title="Query ConnectIPS live to check if user paid"
                              className="px-2.5 py-1 text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 rounded-lg hover:bg-amber-100 transition disabled:opacity-50"
                            >
                              Reconcile
                            </button>
                          )}
                          {row.status === 'pending' && (
                            <button
                              onClick={() => handleMarkPaid(paymentId)}
                              disabled={isProcessing}
                              className="px-2.5 py-1 text-xs font-semibold bg-green-50 text-green-700 border border-green-200 rounded-lg hover:bg-green-100 transition disabled:opacity-50"
                            >
                              Mark Paid
                            </button>
                          )}
                          {row.status === 'completed' && (
                            <button
                              onClick={() => handleRefund(paymentId)}
                              disabled={isProcessing}
                              className="px-2.5 py-1 text-xs font-semibold bg-red-50 text-red-700 border border-red-200 rounded-lg hover:bg-red-100 transition disabled:opacity-50"
                            >
                              Refund
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
