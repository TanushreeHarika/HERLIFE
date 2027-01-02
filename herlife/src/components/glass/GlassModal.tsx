import { ReactNode, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';

interface GlassModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'full';
  showCloseButton?: boolean;
}

const sizeClasses = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  full: 'max-w-full mx-4',
};

export function GlassModal({ isOpen, onClose, title, children, size = 'md', showCloseButton = true }: GlassModalProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div
              className="absolute inset-0 bg-dark-peony/35 backdrop-blur-sm"
              onClick={onClose}
            />
            {/* Modal */}
            <motion.div
              className={`ios-sheet glass-modal relative w-full ${sizeClasses[size]} z-10 rounded-t-[28px] p-5 pb-[calc(24px+env(safe-area-inset-bottom))] max-h-[90dvh] overflow-y-auto sm:rounded-[28px] sm:pb-6`}
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 10 }}
              transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            >
              <div className="mx-auto mb-5 h-1 w-9 rounded-full bg-deep-rose/20 sm:hidden" />
              {(title || showCloseButton) && (
                <div className="flex items-center justify-between mb-5">
                  {title && (
                    <h2 className="font-heading font-700 text-lg text-dark-peony">{title}</h2>
                  )}
                  {showCloseButton && (
                    <button
                      onClick={onClose}
                      className="ml-auto p-2 rounded-full hover:bg-petal-blush/60 text-muted-mauve transition-colors"
                      aria-label="Close"
                    >
                      <X size={18} />
                    </button>
                  )}
                </div>
              )}
              {children}
            </motion.div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
