'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { bannersApi } from '@/lib/api';
import type { UrgentAlertConfig } from '@/types';
import { Megaphone, Save } from '@/lib/icons';

export default function UrgentAlertEditor() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [isActive, setIsActive] = useState(true);
  const [badge, setBadge] = useState('URGENT ALERT');
  const [message, setMessage] = useState(
    'Limited passes remaining for upcoming live events & festival shows. Secure your passes now!'
  );
  const [linkText, setLinkText] = useState('View Events');
  const [linkHref, setLinkHref] = useState('/events');

  useEffect(() => {
    bannersApi
      .getUrgentAlert()
      .then((res) => {
        const alert: UrgentAlertConfig | undefined = res.data?.urgent_alert;
        if (alert) {
          setIsActive(Boolean(alert.is_active));
          setBadge(alert.badge || 'URGENT ALERT');
          setMessage(alert.message || '');
          setLinkText(alert.link_text || '');
          setLinkHref(alert.link_href || '');
        }
      })
      .catch((err) => {
        console.error('Failed to load urgent alert config:', err);
        toast.error('Failed to load urgent alert configuration.');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isActive && !message.trim()) {
      toast.error('Please enter an announcement message when Urgent Alert is active.');
      return;
    }

    setSaving(true);
    try {
      const res = await bannersApi.updateUrgentAlert({
        is_active: isActive,
        badge: badge.trim() || 'URGENT ALERT',
        message: message.trim(),
        link_text: linkText.trim() || null,
        link_href: linkHref.trim() || null,
      });
      const updated = res.data?.urgent_alert;
      if (updated) {
        setIsActive(Boolean(updated.is_active));
        setBadge(updated.badge || 'URGENT ALERT');
        setMessage(updated.message || '');
        setLinkText(updated.link_text || '');
        setLinkHref(updated.link_href || '');
      }
      toast.success('Top Urgent Alert bar updated!');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to update urgent alert.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-stone-200 rounded-3xl p-6 animate-pulse h-56" />
    );
  }

  return (
    <div className="bg-white border border-[#E6E1D8] rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-4">
        <div>
          <h2 className="font-serif text-xl sm:text-2xl font-light text-stone-900 flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-red-600" />
            Top Urgent Alert Bar
          </h2>
          <p className="text-stone-500 text-xs mt-0.5">
            Manage the red emergency-blink announcement bar displayed at the very top of the website.
          </p>
        </div>

        <label className="flex items-center gap-3 cursor-pointer select-none">
          <span className="text-xs font-medium text-stone-700">
            {isActive ? 'Active on Website' : 'Hidden'}
          </span>
          <button
            type="button"
            onClick={() => setIsActive(!isActive)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              isActive ? 'bg-red-600' : 'bg-stone-300'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                isActive ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </label>
      </div>

      {/* Live Preview */}
      <div className="space-y-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400 block">
          Live Header Preview
        </span>
        {isActive ? (
          <div className="bg-[#121316] text-[#E6E1D8] border border-red-500/30 rounded-lg text-[11px] py-2 px-4">
            <div className="flex items-center justify-between gap-3 min-w-0">
              <div className="flex items-center gap-2 sm:gap-3 truncate min-w-0">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600 shadow-[0_0_8px_rgba(239,68,68,0.9)]" />
                </span>
                <span className="tracking-[0.14em] uppercase text-[9px] font-bold text-red-400 bg-red-950/70 border border-red-500/30 px-2 py-0.5 rounded-[2px] shrink-0">
                  {badge.trim() || 'URGENT ALERT'}
                </span>
                <span className="truncate text-white font-normal text-[11px]">
                  {message.trim() || 'Your urgent announcement text will appear here...'}
                </span>
              </div>
              {linkHref.trim() && (
                <span className="text-[#DFBF7A] font-medium underline underline-offset-2 shrink-0 text-[10px]">
                  {linkText.trim() || 'Explore'} →
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-stone-100 border border-dashed border-stone-300 rounded-lg py-2.5 px-4 text-xs text-stone-400 text-center">
            Urgent Alert bar is currently hidden from visitors. Toggle &quot;Active on Website&quot; above to display it.
          </div>
        )}
      </div>

      {/* Form */}
      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-stone-500 mb-1">
              Badge Label
            </label>
            <input
              type="text"
              maxLength={40}
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              placeholder="e.g. URGENT ALERT"
              className="w-full text-xs px-3.5 py-2.5 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-stone-500 mb-1">
              Announcement Message *
            </label>
            <input
              type="text"
              maxLength={300}
              required={isActive}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="e.g. Limited passes remaining for upcoming live events & festival shows. Secure your passes now!"
              className="w-full text-xs px-3.5 py-2.5 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-stone-500 mb-1">
              Action Link Label (Optional)
            </label>
            <input
              type="text"
              maxLength={60}
              value={linkText}
              onChange={(e) => setLinkText(e.target.value)}
              placeholder="e.g. View Events"
              className="w-full text-xs px-3.5 py-2.5 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-stone-500 mb-1">
              Action Link URL / Path (Optional)
            </label>
            <input
              type="text"
              maxLength={300}
              value={linkHref}
              onChange={(e) => setLinkHref(e.target.value)}
              placeholder="e.g. /events or https://..."
              className="w-full text-xs px-3.5 py-2.5 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#181716] text-white text-xs font-medium uppercase tracking-wider rounded-xl hover:bg-stone-800 disabled:opacity-50 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Urgent Alert'}
          </button>
        </div>
      </form>
    </div>
  );
}
