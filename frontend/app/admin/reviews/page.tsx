'use client';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

export default function AdminReviewsPage() {
  const [data, setData]       = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') ?? '' : '';
    fetch(`/api/v1/admin/reviews?limit=30`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(d => setData(d.data ?? []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-7">
      <div className="flex justify-between items-center mb-6">
        <h1 className="font-serif text-3xl font-light capitalize">reviews</h1>
      </div>
      {loading ? (
        <div className="animate-pulse bg-white rounded-2xl h-64 border border-stone-200" />
      ) : data.length === 0 ? (
        <div className="text-center py-20 text-stone-400">
          <p className="text-3xl mb-3">📋</p>
          <p>No reviews found</p>
        </div>
      ) : (
        <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm admin-table">
              <thead>
                <tr>
                  <th>ID</th><th>Details</th><th>Status</th><th>Amount</th><th>Date</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.map((row: any) => (
                  <tr key={row.id ?? row._id}>
                    <td className="font-mono text-xs text-stone-400">
                      {String(row.id ?? row._id ?? '').slice(-8).toUpperCase()}
                    </td>
                    <td>
                      <div className="font-medium text-sm">
                        {row.name ?? row.title ?? row.order_number ?? row.ticket_number ?? row.email ?? row.action ?? '—'}
                      </div>
                      {row.category   && <span className="text-xs text-stone-400">{row.category}</span>}
                      {row.first_name && <span className="text-xs text-stone-400"> {row.first_name} {row.last_name}</span>}
                      {row.body       && <p className="text-xs text-stone-400 truncate max-w-[200px]">{row.body}</p>}
                    </td>
                    <td>
                      {row.status && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 capitalize">
                          {row.status}
                        </span>
                      )}
                      {row.is_active !== undefined && !row.status && (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${row.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-500'}`}>
                          {row.is_active ? 'Active' : 'Inactive'}
                        </span>
                      )}
                      {row.is_approved !== undefined && (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ml-1 ${row.is_approved ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                          {row.is_approved ? 'Approved' : 'Pending'}
                        </span>
                      )}
                    </td>
                    <td className="font-semibold text-sm">
                      {row.total_price != null && `Rs. ${row.total_price}`}
                      {row.total != null        && `Rs. ${row.total}`}
                      {row.amount != null       && `Rs. ${row.amount}`}
                      {row.price != null        && `Rs. ${row.price}`}
                      {row.rating != null       && `${row.rating}★`}
                    </td>
                    <td className="text-stone-400 text-xs">
                      {row.created_at ? new Date(row.created_at).toLocaleDateString() : '—'}
                    </td>
                    <td>
                      <button onClick={() => toast.info(`ID: ${String(row.id ?? '').slice(-8)}`)}
                        className="text-amber-600 text-xs hover:underline mr-2">View</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
