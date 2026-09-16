'use client';

import { useEffect, useState } from 'react';
import { adminApi } from '@/lib/api';
import { toast } from 'sonner';

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [hotelsEnabled, setHotelsEnabled] = useState(true);

  useEffect(() => {
    adminApi.getConfig()
      .then((res) => {
        setHotelsEnabled(res.data.is_hotel_section_enabled);
      })
      .catch((err) => {
        toast.error('Failed to load system settings.');
        console.error(err);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleToggleHotels = async (checked: boolean) => {
    setUpdating(true);
    try {
      await adminApi.updateConfig({ is_hotel_section_enabled: checked });
      setHotelsEnabled(checked);
      toast.success(`Hotel booking module ${checked ? 'activated' : 'deactivated'} successfully.`);
    } catch (err) {
      toast.error('Failed to update system settings.');
      console.error(err);
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="p-7 space-y-5">
        <div className="animate-pulse bg-white rounded-2xl h-48 border border-stone-200" />
      </div>
    );
  }

  return (
    <div className="p-7 max-w-4xl space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-light text-stone-900">System Settings</h1>
        <p className="text-stone-400 text-xs mt-1">Configure global platform modules and settings</p>
      </div>

      <div className="bg-white border border-stone-200 rounded-3xl p-6 shadow-sm space-y-6">
        <div className="border-b border-stone-100 pb-4">
          <h2 className="font-serif text-xl font-light text-stone-900">Optional Modules</h2>
          <p className="text-stone-400 text-xs">Deactivate or activate optional business areas on-demand</p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 px-4 rounded-2xl hover:bg-stone-50 transition">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-stone-900 flex items-center gap-2">
              <span>🏨</span> Hotel Booking Module
            </p>
            <p className="text-xs text-stone-500 max-w-xl leading-relaxed">
              When deactivated, the hotel navigation link will be hidden from the homepage navbar, and all public search, room listing, and hotel booking endpoints will return a paused state.
            </p>
          </div>

          <div className="shrink-0 flex items-center">
            <button
              onClick={() => handleToggleHotels(!hotelsEnabled)}
              disabled={updating}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 ${
                hotelsEnabled ? 'bg-amber-400' : 'bg-stone-200'
              } ${updating ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 ${
                  hotelsEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
