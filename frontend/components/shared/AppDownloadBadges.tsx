'use client';

import React from 'react';
import { toast } from 'sonner';

interface AppDownloadBadgesProps {
  layout?: 'vertical' | 'horizontal';
  className?: string;
}

export default function AppDownloadBadges({
  layout = 'vertical',
  className = '',
}: AppDownloadBadgesProps) {
  const handleStoreClick = (store: 'iOS' | 'Android') => {
    toast.info(
      store === 'iOS'
        ? 'Krazy Nepal iOS App is coming soon to the Apple App Store!'
        : 'Krazy Nepal Android App is coming soon to the Google Play Store!',
      {
        description: 'Our mobile team is putting the final touches on our release. Stay tuned!',
      }
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent, store: 'iOS' | 'Android') => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleStoreClick(store);
    }
  };

  return (
    <div
      className={`flex ${
        layout === 'vertical' ? 'flex-col gap-2.5' : 'flex-row flex-wrap gap-3'
      } ${className}`}
    >
      {/* iOS App Store Badge */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => handleStoreClick('iOS')}
        onKeyDown={(e) => handleKeyDown(e, 'iOS')}
        aria-label="Download on the App Store (Coming Soon)"
        title="Krazy Nepal iOS App - Coming Soon"
        className="group relative flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/15 hover:border-[#C5A059]/70 transition-all duration-200 cursor-pointer select-none shadow-md hover:shadow-lg w-full max-w-[210px]"
      >
        <div className="text-white shrink-0 group-hover:scale-105 transition-transform duration-200">
          <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.63-.78 1.06-1.85.94-2.94-.91.04-2.03.61-2.69 1.39-.58.67-1.09 1.76-.96 2.82 1.02.08 2.08-.49 2.71-1.27z" />
          </svg>
        </div>
        <div className="flex flex-col items-start leading-none min-w-0">
          <span className="flex items-center gap-1.5 text-[9px] font-semibold tracking-wider uppercase text-amber-400">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block animate-pulse shrink-0" />
            COMING SOON
          </span>
          <span className="text-sm font-semibold text-white tracking-tight mt-1">
            App Store
          </span>
        </div>
      </div>

      {/* Google Play Badge */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => handleStoreClick('Android')}
        onKeyDown={(e) => handleKeyDown(e, 'Android')}
        aria-label="Get it on Google Play (Coming Soon)"
        title="Krazy Nepal Android App - Coming Soon"
        className="group relative flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/15 hover:border-[#C5A059]/70 transition-all duration-200 cursor-pointer select-none shadow-md hover:shadow-lg w-full max-w-[210px]"
      >
        <div className="shrink-0 group-hover:scale-105 transition-transform duration-200">
          <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M3.609 1.814A1.4 1.4 0 0 0 3 3.067v17.866c0 .488.232.942.609 1.253l9.883-9.933L3.609 1.814z"
              fill="#00E676"
            />
            <path
              d="M16.892 9.654l-3.4 3.4 3.4 3.4 3.896-2.25c1.109-.64 1.109-1.68 0-2.32l-3.896-2.23z"
              fill="#FFD600"
            />
            <path
              d="M13.492 13.054L3.609 22.186c.465.385 1.144.423 1.764.064l11.519-6.65-3.4-2.546z"
              fill="#FF334B"
            />
            <path
              d="M13.492 10.946l3.4-2.546-11.519-6.65C4.753 1.391 4.074 1.429 3.609 1.814l9.883 9.132z"
              fill="#00B0FF"
            />
          </svg>
        </div>
        <div className="flex flex-col items-start leading-none min-w-0">
          <span className="flex items-center gap-1.5 text-[9px] font-semibold tracking-wider uppercase text-amber-400">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block animate-pulse shrink-0" />
            COMING SOON
          </span>
          <span className="text-sm font-semibold text-white tracking-tight mt-1">
            Google Play
          </span>
        </div>
      </div>
    </div>
  );
}
