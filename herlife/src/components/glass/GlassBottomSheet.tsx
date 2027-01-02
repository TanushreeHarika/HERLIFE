import { ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface GlassBottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  snapHeight?: 'half' | 'full' | 'auto';
}

export function GlassBottomSheet({ isOpen, onClose, title, children, snapHeight = 'auto' }: GlassBottomSheetProps) {
  const heightClass = {
    half: 'h-[55dvh]',
    full: 'h-[90dvh]',
    auto: 'max-h-[85dvh]',
  }[snapHeight];

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          <motion.div
            className="absolute inset-0 bg-dark-peony/30 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className={`glass-bottom-sheet relative z-10 p-6 pb-safe-bottom ${heightClass} overflow-y-auto`}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 500, damping: 40 }}
          >
            {/* Drag handle */}
            <div className="absolute top-3 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full bg-petal-blush/60" />

            {title && (
              <h3 className="font-heading font-semibold text-lg text-dark-peony mb-5 mt-2">{title}</h3>
            )}
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
