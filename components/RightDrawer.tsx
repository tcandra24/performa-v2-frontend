'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';

interface RightDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  widthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function RightDrawer({
  open,
  onClose,
  title,
  description,
  widthClass = 'w-[480px]',
  children,
  footer,
}: RightDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-on-surface/40"
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-title"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
            className={`relative z-10 ${widthClass} max-w-full h-dvh max-h-dvh bg-surface border-l border-border rounded-none sm:rounded-l-xl shadow-2xl flex flex-col justify-between`}
          >
            <header className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-border flex items-start justify-between gap-3 sm:gap-4 shrink-0">
              <div className="flex flex-col gap-1 min-w-0">
                <h2 id="drawer-title" className="text-[16px] font-semibold leading-6 text-on-surface truncate">
                  {title}
                </h2>
                {description && (
                  <p className="text-[12px] leading-4 text-on-surface-muted">{description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup panel"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-muted hover:text-on-surface hover:bg-surface-muted transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">{children}</div>

            {footer && (
              <footer className="px-4 py-3.5 sm:px-6 sm:py-4 border-t border-border bg-surface flex flex-wrap items-center justify-end gap-2.5 sm:gap-3 shrink-0">
                {footer}
              </footer>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
