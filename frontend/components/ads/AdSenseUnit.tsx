'use client';

import { useEffect, useRef, useState } from 'react';

interface AdSenseUnitProps {
  /** The ad unit slot ID generated in Google AdSense console */
  slot?: string;
  /** Ad format: auto, fluid, rectangle, horizontal, or vertical */
  format?: 'auto' | 'fluid' | 'rectangle' | 'horizontal' | 'vertical';
  /** In-feed ad layout key if using in-feed native style */
  layoutKey?: string;
  /** Responsive ad sizing */
  responsive?: boolean;
  /** Extra CSS classes for the container */
  className?: string;
  /** Show subtle 'Advertisement' label for Google policy compliance */
  showLabel?: boolean;
}

export default function AdSenseUnit({
  slot,
  format = 'auto',
  layoutKey,
  responsive = true,
  className = '',
  showLabel = true,
}: AdSenseUnitProps) {
  const adRef = useRef<HTMLModElement | null>(null);
  const pushedRef = useRef(false);
  const [adBlocked, setAdBlocked] = useState(false);

  const clientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID;
  const isDev = process.env.NODE_ENV === 'development';

  useEffect(() => {
    // Only attempt to push if we have a valid client ID and have not pushed yet
    if (!clientId || pushedRef.current) return;

    try {
      if (typeof window !== 'undefined') {
        const adsbygoogle = (window as unknown as { adsbygoogle?: unknown[] }).adsbygoogle || [];
        (window as unknown as { adsbygoogle: unknown[] }).adsbygoogle = adsbygoogle;
        
        // Push ad unit to queue
        adsbygoogle.push({});
        pushedRef.current = true;
      }
    } catch (err) {
      console.warn('AdSense unit push skipped or blocked:', err);
      setAdBlocked(true);
    }
  }, [clientId, slot]);

  // If no AdSense ID configured yet, render dev preview or collapse cleanly
  if (!clientId) {
    if (isDev) {
      return (
        <div
          className={`border border-dashed border-[#DFBF7A]/40 bg-[#FAF8F5] text-stone-500 rounded-xl p-4 text-center my-6 ${className}`}
        >
          <span className="text-[10px] tracking-widest uppercase font-semibold text-[#8A1F2D] block mb-1">
            Google AdSense Unit (Preview)
          </span>
          <p className="text-xs text-stone-500 font-light">
            Slot: <span className="font-mono text-stone-700">{slot || 'default-slot'}</span> | Format: {format}
          </p>
          <p className="text-[11px] text-stone-400 mt-1">
            Set <code className="bg-stone-200/60 px-1 py-0.5 rounded text-[10px]">NEXT_PUBLIC_ADSENSE_CLIENT_ID</code> in .env to activate live Google ads.
          </p>
        </div>
      );
    }
    return null;
  }

  if (adBlocked) {
    return null;
  }

  return (
    <div className={`adsense-wrapper my-6 overflow-hidden text-center ${className}`}>
      {showLabel && (
        <div className="text-[9px] uppercase tracking-widest text-stone-400 mb-1 select-none">
          Advertisement
        </div>
      )}
      <div className="flex justify-center items-center min-h-[90px] w-full">
        <ins
          ref={adRef}
          className="adsbygoogle"
          style={{ display: 'block' }}
          data-ad-client={clientId}
          data-ad-slot={slot || ''}
          data-ad-format={format}
          data-ad-layout-key={layoutKey}
          data-full-width-responsive={responsive ? 'true' : 'false'}
        />
      </div>
    </div>
  );
}
