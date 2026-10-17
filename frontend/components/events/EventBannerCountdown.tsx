'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

interface EventBannerCountdownProps {
  targetDate: string | Date;
  endDate?: string | Date;
  venue?: string;
  variant?: 'hero' | 'compact';
}

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export default function EventBannerCountdown({
  targetDate,
  endDate,
  venue,
  variant = 'hero',
}: EventBannerCountdownProps) {
  const [timeLeft, setTimeLeft] = useState<TimeLeft>({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const [status, setStatus] = useState<'upcoming' | 'live' | 'ended'>('upcoming');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (!targetDate) return;

    const calculateTime = () => {
      const now = Date.now();
      const startTime = new Date(targetDate).getTime();
      const endTime = endDate
        ? new Date(endDate).getTime()
        : startTime + 4 * 60 * 60 * 1000; // default 4-hour event duration

      if (now < startTime) {
        setStatus('upcoming');
        const diff = startTime - now;
        setTimeLeft({
          days: Math.floor(diff / (1000 * 60 * 60 * 24)),
          hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
          minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
          seconds: Math.floor((diff % (1000 * 60)) / 1000),
        });
      } else if (now >= startTime && now <= endTime) {
        setStatus('live');
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      } else {
        setStatus('ended');
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      }
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [targetDate, endDate]);

  if (!mounted || !targetDate) {
    return null;
  }

  if (status === 'live') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 backdrop-blur-md shadow-lg shadow-emerald-900/30"
      >
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
        </span>
        <span className="text-xs sm:text-sm font-semibold tracking-wider uppercase">
          Happening Live Right Now!
        </span>
      </motion.div>
    );
  }

  if (status === 'ended') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-black/60 border border-white/20 text-stone-300 backdrop-blur-md"
      >
        <span className="text-xs sm:text-sm font-medium tracking-wider uppercase text-white/70">
          Celebration Concluded
        </span>
      </motion.div>
    );
  }

  const units = [
    { label: 'Days', value: timeLeft.days },
    { label: 'Hours', value: timeLeft.hours },
    { label: 'Minutes', value: timeLeft.minutes },
    { label: 'Seconds', value: timeLeft.seconds },
  ];

  if (variant === 'compact') {
    return (
      <div className="flex items-center gap-2 text-center">
        {units.map((unit, idx) => (
          <div
            key={unit.label}
            className="flex items-center gap-1.5"
          >
            <div className="bg-black/70 border border-[#DFBF7A]/40 rounded px-2 py-1 min-w-[42px]">
              <span className="font-serif text-base sm:text-lg text-[#DFBF7A] font-light leading-none tabular-nums">
                {String(unit.value).padStart(2, '0')}
              </span>
              <span className="text-[8px] uppercase tracking-wider text-white/60 block leading-tight">
                {unit.label.slice(0, 1)}
              </span>
            </div>
            {idx < units.length - 1 && (
              <span className="text-[#DFBF7A]/60 font-serif text-sm">:</span>
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 15, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.96 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="flex flex-col items-center"
    >
      {/* Header Tag */}
      <div className="flex items-center gap-2 mb-2 sm:mb-3">
        <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs uppercase tracking-[0.25em] text-[#DFBF7A] font-medium bg-[#DFBF7A]/10 px-3 py-0.5 rounded-full border border-[#DFBF7A]/20">
          <span className="w-1.5 h-1.5 rounded-full bg-[#DFBF7A] animate-pulse" />
          Event Countdown
        </span>
      </div>

      {/* Countdown Unit Boxes */}
      <div className="flex items-center gap-1 sm:gap-3 md:gap-4 justify-center">
        {units.map((unit, idx) => (
          <div key={unit.label} className="flex items-center">
            <div className="group relative flex flex-col items-center justify-center bg-black/60 backdrop-blur-md border border-[#DFBF7A]/40 hover:border-[#DFBF7A] transition-colors duration-300 rounded-[2px] px-1.5 py-1.5 sm:px-4 sm:py-3 min-w-[48px] sm:min-w-[76px] md:min-w-[92px] shadow-[0_8px_30px_rgba(0,0,0,0.5)]">
              {/* Subtle gold corner accent */}
              <div className="absolute top-0 right-0 w-1.5 h-1.5 sm:w-2 sm:h-2 border-t border-r border-[#DFBF7A]/70" />
              <div className="absolute bottom-0 left-0 w-1.5 h-1.5 sm:w-2 sm:h-2 border-b border-l border-[#DFBF7A]/70" />

              <span className="font-serif text-xl sm:text-4xl md:text-5xl font-light text-[#DFBF7A] tracking-tight tabular-nums leading-none">
                {String(unit.value).padStart(2, '0')}
              </span>
              <span className="text-[7px] sm:text-[9px] md:text-[10px] tracking-[0.14em] sm:tracking-[0.2em] uppercase text-white/70 mt-1 sm:mt-1.5 font-medium">
                {unit.label}
              </span>
            </div>

            {idx < units.length - 1 && (
              <span className="text-[#DFBF7A]/50 font-serif text-sm sm:text-2xl md:text-3xl ml-1 sm:ml-3 md:ml-4 select-none animate-pulse">
                :
              </span>
            )}
          </div>
        ))}
      </div>
    </motion.div>
  );
}
