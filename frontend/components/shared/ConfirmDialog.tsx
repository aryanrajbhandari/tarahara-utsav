'use client';

import { motion, AnimatePresence } from 'framer-motion';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isDestructive?: boolean;
}

export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  isDestructive = false,
}: ConfirmDialogProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          {/* Backdrop Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.25 }}
            className="bg-[#FAF8F5] rounded-[2px] border border-[#E6E1D8] shadow-2xl p-6 sm:p-8 w-full max-w-md relative z-10"
          >
            <div className="flex items-center gap-3 mb-3">
              <span className={`text-lg ${isDestructive ? 'text-[#8A1F2D]' : 'text-[#C5A059]'}`}>
                {isDestructive ? '⚠' : '✦'}
              </span>
              <h3 className="font-serif text-2xl font-light text-[#181716]">
                {title}
              </h3>
            </div>

            <p className="text-stone-600 text-xs sm:text-sm font-light leading-relaxed mb-6">
              {message}
            </p>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E6E1D8]">
              <button
                type="button"
                onClick={onClose}
                className="btn-resort-outline py-2.5 px-5 text-[10px]"
              >
                {cancelText}
              </button>
              <button
                type="button"
                onClick={() => {
                  onConfirm();
                  onClose();
                }}
                className={`py-2.5 px-6 text-[10px] font-semibold uppercase tracking-[0.14em] rounded-[2px] transition-colors ${
                  isDestructive
                    ? 'bg-[#8A1F2D] hover:bg-[#6B1420] text-white'
                    : 'bg-[#0E0F12] hover:bg-[#23252B] text-[#C5A059]'
                }`}
              >
                {confirmText}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
