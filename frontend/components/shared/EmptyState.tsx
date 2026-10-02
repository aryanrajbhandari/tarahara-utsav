'use client';

import { motion } from 'framer-motion';

interface EmptyStateProps {
  icon: string | React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  accentColor?: string;
}

export default function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="w-full py-16 px-6 sm:px-10 flex flex-col items-center justify-center border border-[#E6E1D8] bg-white rounded-[2px] shadow-sm text-center max-w-lg mx-auto my-8"
    >
      {/* Icon Frame */}
      <div className="w-14 h-14 rounded-[2px] bg-[#FAF8F5] border border-[#E6E1D8] flex items-center justify-center text-2xl mb-4 text-[#A07840]">
        {icon}
      </div>

      {/* Typography */}
      <h3 className="font-serif text-2xl sm:text-3xl font-light text-[#181716] mb-2 tracking-normal">
        {title}
      </h3>
      <p className="text-stone-500 text-xs sm:text-sm max-w-sm mb-6 font-light leading-relaxed">
        {description}
      </p>

      {/* Action CTA */}
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="btn-resort-primary py-2.5 px-6 text-[10px]"
        >
          {actionLabel} →
        </button>
      )}
    </motion.div>
  );
}
