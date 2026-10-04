'use client';

import { useEffect, useState } from 'react';

const ACTION_COLORS: Record<string, string> = {
  create: 'bg-green-100 text-green-700',
  update: 'bg-blue-100  text-blue-700',
  delete: 'bg-red-100   text-red-600',
  login:  'bg-violet-100 text-violet-700',
  cancel: 'bg-amber-100 text-amber-700',
};

function actionColor(action: string) {
  const key = Object.keys(ACTION_COLORS).find(k => action.includes(k));
  return key ? ACTION_COLORS[key] : 'bg-stone-100 text-stone-600';
}

export default function AdminAuditLogsPage() {
  const [logs,    setLogs]    = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search,  setSearch]  = useState('');
  const [page,    setPage]    = useState(1);
  const [total,   setTotal]   = useState(0);
  const LIMIT = 50;

  function load(p = 1, q = search) {
    setLoading(true);
    const token = localStorage.getItem('access_token') ?? '';
    const params = new URLSearchParams({ page: String(p), limit: String(LIMIT) });
    if (q) params.set('action', q);
    fetch(`/api/v1/admin/audit-logs?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(d => { setLogs(d.data ?? []); setTotal(d.total ?? 0); })
      .finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, []);

  const pages = Math.ceil(total / LIMIT);

  return (
    <div className="p-7">
      <div className="flex justify-between items-center mb-6">
        <h1 className="font-serif text-3xl font-light">Audit Logs</h1>
        <p className="text-sm text-stone-400">{total.toLocaleString()} total events</p>
      </div>

      {/* Search */}
      <div className="mb-5">
        <input
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); load(1, e.target.value); }}
          placeholder="Filter by action (e.g. create_party_palace, login, cancel_booking)…"
          className="w-full max-w-md border border-stone-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-400 transition"
        />
      </div>

      {loading ? (
        <div className="animate-pulse bg-white border border-stone-200 rounded-2xl h-64" />
      ) : logs.length === 0 ? (
        <div className="text-center py-20 text-stone-400">
          <p className="text-3xl mb-3">📋</p>
          <p>No audit logs found</p>
        </div>
      ) : (
        <>
          <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm admin-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Action</th>
                    <th>Resource</th>
                    <th>Resource ID</th>
                    <th>User</th>
                    <th>IP</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log: any) => (
                    <tr key={log.id ?? log._id}>
                      <td className="text-stone-400 text-xs whitespace-nowrap">
                        {log.created_at ? new Date(log.created_at).toLocaleString() : '—'}
                      </td>
                      <td>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${actionColor(log.action ?? '')}`}>
                          {log.action}
                        </span>
                      </td>
                      <td className="text-stone-500 capitalize">{log.resource}</td>
                      <td className="font-mono text-xs text-stone-400">
                        {log.resource_id ? String(log.resource_id).slice(-8).toUpperCase() : '—'}
                      </td>
                      <td className="font-mono text-xs text-stone-400">
                        {log.user_id ? String(log.user_id).slice(-8).toUpperCase() : 'system'}
                      </td>
                      <td className="text-xs text-stone-400">{log.ip_address ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          {pages > 1 && (
            <div className="flex justify-center gap-2 mt-6">
              <button disabled={page === 1} onClick={() => { setPage(p => p - 1); load(page - 1); }}
                className="px-4 py-2 rounded-lg border text-sm disabled:opacity-40 hover:bg-stone-50">← Prev</button>
              {Array.from({ length: Math.min(pages, 7) }, (_, i) => i + 1).map(p => (
                <button key={p} onClick={() => { setPage(p); load(p); }}
                  className={`w-9 h-9 rounded-lg text-sm font-medium ${p === page ? 'bg-stone-900 text-amber-400' : 'border hover:bg-stone-50'}`}>
                  {p}
                </button>
              ))}
              <button disabled={page === pages} onClick={() => { setPage(p => p + 1); load(page + 1); }}
                className="px-4 py-2 rounded-lg border text-sm disabled:opacity-40 hover:bg-stone-50">Next →</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
