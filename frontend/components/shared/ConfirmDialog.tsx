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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-stone-950/40 backdrop-blur-sm"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', duration: 0.3 }}
            className="bg-white rounded-3xl border border-stone-200 shadow-2xl p-6 w-full max-w-md relative z-10 overflow-hidden"
          >
            {/* Destructive / Alert Glow */}
            <div className={`absolute -top-24 -left-24 w-48 h-48 rounded-full blur-3xl pointer-events-none ${
              isDestructive ? 'bg-red-500/5' : 'bg-amber-500/5'
            }`} />

            {/* Icon Block */}
            <div className="flex items-center space-x-4 mb-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg ${
                isDestructive ? 'bg-red-550/10 text-red-600 border border-red-100' : 'bg-amber-50 text-amber-600 border border-amber-100'
              }`}>
                {isDestructive ? '⚠️' : '❓'}
              </div>
              <h3 className="font-serif text-xl font-light text-stone-900 tracking-wide">
                {title}
              </h3>
            </div>

            {/* Message Body */}
            <p className="text-stone-500 text-sm leading-relaxed mb-6">
              {message}
            </p>

            {/* Action Buttons */}
            <div className="flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={onClose}
                className="border border-stone-200 text-stone-600 text-xs font-medium py-2 px-4 rounded-xl hover:bg-stone-50 transition-all"
              >
                {cancelText}
              </button>
              <button
                type="button"
                onClick={() => {
                  onConfirm();
                  onClose();
                }}
                className={`text-xs font-semibold py-2 px-4 rounded-xl transition-all shadow-sm ${
                  isDestructive
                    ? 'bg-red-600 hover:bg-red-700 text-white'
                    : 'bg-stone-900 hover:bg-amber-400 hover:text-stone-900 text-amber-400 border border-stone-900'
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
