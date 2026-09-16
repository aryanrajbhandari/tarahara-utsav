'use client';

import { motion } from 'framer-motion';

interface EmptyStateProps {
  icon: string | React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  accentColor?: string; // e.g., 'amber', 'emerald', 'indigo'
}

export default function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  accentColor = 'amber'
}: EmptyStateProps) {
  const accentStyles = {
    amber: {
      bg: 'bg-amber-500/5',
      border: 'border-amber-500/10',
      iconBg: 'bg-amber-100 text-amber-600',
      glow: 'shadow-amber-500/5',
      btn: 'bg-stone-900 text-amber-400 hover:bg-amber-400 hover:text-stone-900 border-amber-400/20',
    },
    emerald: {
      bg: 'bg-emerald-500/5',
      border: 'border-emerald-500/10',
      iconBg: 'bg-emerald-100 text-emerald-600',
      glow: 'shadow-emerald-500/5',
      btn: 'bg-stone-900 text-emerald-400 hover:bg-emerald-400 hover:text-stone-900 border-emerald-400/20',
    },
    indigo: {
      bg: 'bg-indigo-500/5',
      border: 'border-indigo-500/10',
      iconBg: 'bg-indigo-100 text-indigo-600',
      glow: 'shadow-indigo-500/5',
      btn: 'bg-stone-900 text-indigo-400 hover:bg-indigo-400 hover:text-stone-900 border-indigo-400/20',
    }
  }[accentColor] || {
    bg: 'bg-stone-500/5',
    border: 'border-stone-500/10',
    iconBg: 'bg-stone-100 text-stone-600',
    glow: 'shadow-stone-500/5',
    btn: 'bg-stone-900 text-stone-100 hover:bg-stone-800 border-stone-800',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className={`w-full py-16 px-6 flex flex-col items-center justify-center border ${accentStyles.border} ${accentStyles.bg} rounded-3xl shadow-xl ${accentStyles.glow} backdrop-blur-md text-center max-w-lg mx-auto my-6 overflow-hidden relative`}
    >
      {/* Dynamic background glow */}
      <div className="absolute -top-24 -left-24 w-48 h-48 rounded-full bg-gradient-to-br from-amber-400/10 to-transparent blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-48 h-48 rounded-full bg-gradient-to-tl from-amber-400/10 to-transparent blur-3xl pointer-events-none" />

      {/* Modern floating icon circle */}
      <motion.div
        whileHover={{ scale: 1.08, rotate: 5 }}
        className={`w-16 h-16 rounded-2xl ${accentStyles.iconBg} flex items-center justify-center text-3xl mb-5 shadow-inner`}
      >
        {icon}
      </motion.div>

      {/* Typography */}
      <h3 className="font-serif text-2xl font-light text-stone-900 mb-2 tracking-wide capitalize">
        {title}
      </h3>
      <p className="text-stone-500 text-sm max-w-sm mb-6 leading-relaxed">
        {description}
      </p>

      {/* Optional action button */}
      {actionLabel && onAction && (
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={onAction}
          className={`px-6 py-2.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all duration-300 border ${accentStyles.btn} shadow-md`}
        >
          {actionLabel}
        </motion.button>
      )}
    </motion.div>
  );
}
