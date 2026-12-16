import { motion, AnimatePresence } from 'motion/react';
import { LunaExpression } from '@/types/common';
import lunaSvg from '@/assets/mascot/luna.svg';
import { useReducedMotion } from '@/hooks/useReducedMotion';

interface LunaProps {
  expression?: LunaExpression;
  size?: number | string;
  className?: string;
  showSparkles?: boolean;
  blink?: boolean;
}

const expressionVariants = {
  idle: {
    y: [0, -8, 0],
    rotate: [0, 0, 0],
    scale: 1,
    transition: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
  },
  wave: {
    y: [0, -4, 0],
    rotate: [0, 0, 0],
    scale: 1,
    transition: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
  },
  bounce: {
    scale: [1, 1.15, 0.95, 1],
    y: [0, -12, 2, 0],
    transition: { duration: 0.5, ease: 'easeInOut' },
  },
  celebrate: {
    scale: [1, 1.2, 1.1, 1.15, 1],
    rotate: [0, -10, 10, -5, 0],
    y: [0, -15, -10, -12, 0],
    transition: { duration: 1, ease: 'easeInOut' },
  },
  think: {
    rotate: [0, -8, -8, 0],
    y: [0, -4, -4, 0],
    transition: { duration: 2, repeat: Infinity, ease: 'easeInOut' },
  },
  encourage: {
    y: [0, -5, 0, -3, 0],
    scale: [1, 1.05, 1, 1.03, 1],
    transition: { duration: 2, repeat: Infinity, ease: 'easeInOut' },
  },
  calm: {
    y: [0, -3, 0],
    scale: [1, 1.02, 1],
    transition: { duration: 4, repeat: Infinity, ease: 'easeInOut' },
  },
  concerned: {
    rotate: [-5, 5, -5],
    transition: { duration: 1, repeat: 2, ease: 'easeInOut' },
  },
};

const sparkleVariants = {
  hidden: { opacity: 0, scale: 0 },
  visible: {
    opacity: [0, 1, 0],
    scale: [0, 1.2, 0],
    transition: { duration: 0.6, staggerChildren: 0.1 },
  },
};

export function LunaMascot({ expression = 'idle', size = 160, className = '', showSparkles = false, blink = false }: LunaProps) {
  const reducedMotion = useReducedMotion();
  const isCelebrating = !reducedMotion && (expression === 'celebrate' || expression === 'bounce');

  return (
    <div className={`relative inline-block ${className}`} style={{ width: size, height: size }}>
      {/* Glow behind Luna */}
      <div
        className="absolute inset-0 rounded-full blur-2xl opacity-30"
        style={{
          background: 'radial-gradient(circle, #F070A8 0%, rgba(240,112,168,0) 70%)',
          transform: 'scale(0.8) translateY(20%)',
        }}
      />

      {/* Luna body */}
      <motion.div
        variants={expressionVariants}
        animate={reducedMotion ? undefined : expression}
        whileHover={reducedMotion ? undefined : { scale: 1.04, rotate: -2 }}
        style={{ width: '100%', height: '100%' }}
        className="relative"
      >
        <img
          src={lunaSvg}
          alt="Luna — your HERLIFE companion"
          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
          draggable={false}
        />
        {blink && !reducedMotion && (
          <>
            <span aria-hidden="true" className="luna-blink luna-blink-left" />
            <span aria-hidden="true" className="luna-blink luna-blink-right" />
          </>
        )}
      </motion.div>

      {/* Celebration sparkles */}
      <AnimatePresence>
        {((showSparkles && !reducedMotion) || isCelebrating) && (
          <>
            {[
              { x: -24, y: -16, delay: 0, color: '#F070A8', size: 8 },
              { x: 24, y: -20, delay: 0.1, color: '#D84080', size: 6 },
              { x: -32, y: 8, delay: 0.2, color: '#FCD4E6', size: 5 },
              { x: 36, y: 4, delay: 0.15, color: '#F8A8CC', size: 7 },
              { x: 0, y: -32, delay: 0.05, color: '#B01050', size: 6 },
            ].map((s, i) => (
              <motion.div
                key={i}
                className="absolute pointer-events-none"
                style={{
                  left: `calc(50% + ${s.x}px)`,
                  top: `calc(30% + ${s.y}px)`,
                  width: s.size,
                  height: s.size,
                  borderRadius: '50%',
                  background: s.color,
                }}
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: [0, 1, 0], scale: [0, 1.5, 0], y: [0, -20] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.8, delay: s.delay, repeat: isCelebrating ? Infinity : 0, repeatDelay: 0.4 }}
              />
            ))}
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
