import React, { useEffect, useState, useMemo } from 'react';
import { motion as m, AnimatePresence } from 'framer-motion';
import { Sparkles, X } from 'lucide-react';
import { useBrand } from './BrandContext';
import { FoilBalloonDigit } from './Hanging2027Balloons';

const motion = m as any;

const STORAGE_KEY = 'flixora_ny2027_popup_seen';

const isNewYearActive = (seasonalTheme: string): boolean => {
  if (seasonalTheme === 'NewYear2027') return true;
  if (seasonalTheme !== 'Auto') return false;
  const now = new Date();
  const month = now.getMonth();
  const day = now.getDate();
  return (month === 11 && day >= 26) || month === 0;
};

interface NewYearPopupProps {
  ready: boolean;
}

export const NewYearPopup: React.FC<NewYearPopupProps> = ({ ready }) => {
  const { seasonalTheme, reducedMotion } = useBrand();
  const [open, setOpen] = useState(false);

  const showAllowed = isNewYearActive(seasonalTheme);

  useEffect(() => {
    if (!ready || !showAllowed) return;
    try {
      if (sessionStorage.getItem(STORAGE_KEY) === '1') return;
    } catch {
      // Continue cleanly if sessionStorage is unavailable
    }

    const timer = setTimeout(() => {
      setOpen(true);
    }, 550);
    return () => clearTimeout(timer);
  }, [ready, showAllowed]);

  const handleClose = () => {
    setOpen(false);
    try {
      sessionStorage.setItem(STORAGE_KEY, '1');
    } catch {}
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const sparkles = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        x: (i % 2 === 0 ? -1 : 1) * (120 + (i * 19) % 130),
        y: -85 + (i * 23) % 170,
        delay: (i % 5) * 0.12,
        size: 3 + (i % 3) * 1.5,
        color: i % 3 === 0 ? '#F5C86B' : i % 3 === 1 ? '#FDE68A' : '#E2E8F0',
      })),
    []
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="ny-popup-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          onClick={handleClose}
          className="fixed inset-0 z-[4500] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        >
          {/* Subtle animated golden sparkle bursts around the card */}
          {!reducedMotion &&
            sparkles.map((s, idx) => (
              <motion.span
                key={idx}
                aria-hidden="true"
                initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
                animate={{ opacity: [0, 1, 0], scale: [0, 1.3, 0.4], x: s.x, y: s.y }}
                transition={{ duration: 1.5, delay: 0.15 + s.delay, ease: 'easeOut' }}
                className="pointer-events-none rounded-full"
                style={{
                  position: 'fixed',
                  width: `${s.size}px`,
                  height: `${s.size}px`,
                  backgroundColor: s.color,
                  boxShadow: `0 0 10px ${s.color}`,
                }}
              />
            ))}

          <motion.div
            key="ny-popup-card"
            initial={{ opacity: 0, scale: 0.88, y: 26 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 18 }}
            transition={{ type: 'spring', stiffness: 180, damping: 18 }}
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-[28px] p-7 sm:p-8 text-center overflow-hidden border border-amber-200/30 shadow-2xl"
            style={{
              background:
                'linear-gradient(155deg, rgba(245, 200, 107, 0.18) 0%, rgba(15, 14, 24, 0.94) 48%, rgba(12, 11, 20, 0.96) 100%)',
              boxShadow:
                'inset 0 1px 0 rgba(254, 243, 199, 0.45), 0 30px 80px -20px rgba(0, 0, 0, 0.9), 0 0 40px -16px rgba(245, 200, 107, 0.4)',
            }}
          >
            {/* Top shimmer edge */}
            <div className="ny-top-ribbon absolute top-0 left-0 right-0 h-[2px]" />

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close New Year greeting"
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-white/70 hover:text-white transition-colors"
            >
              <X size={16} />
            </button>

            {/* Floating mini 2027 foil balloons */}
            <div className="flex items-center justify-center gap-1 mt-1 mb-4">
              {(['2', '0', '2', '7'] as const).map((digit, i) => (
                <motion.div
                  key={i}
                  initial={{ y: 18, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 160,
                    damping: 14,
                    delay: 0.12 + i * 0.06,
                  }}
                >
                  <motion.div
                    animate={reducedMotion ? undefined : { y: [0, -5, 0] }}
                    transition={{
                      duration: 2.8 + i * 0.25,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                  >
                    <FoilBalloonDigit
                      digit={digit}
                      size={40}
                      variant={i % 2 === 0 ? 'gold' : 'champagne'}
                    />
                  </motion.div>
                </motion.div>
              ))}
            </div>

            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-300/10 border border-amber-200/25 mb-3">
              <Sparkles size={12} className="text-amber-300" />
              <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-amber-200">
                Wishing You Joy
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-3">
              Happy New Year, <span className="ny-badge-2027">2027!</span>
            </h2>

            <p className="text-sm sm:text-[15px] text-white/75 leading-relaxed mb-6">
              May this new year be very happy for you — filled with laughter, good health,
              unforgettable movies, and brighter moments every single day.
            </p>

            <button
              type="button"
              onClick={handleClose}
              className="w-full h-12 rounded-full font-bold text-sm tracking-wide transition-all hover:scale-[1.02] active:scale-[0.98] shadow-xl cursor-pointer"
              style={{
                background: 'linear-gradient(90deg, #FDE68A 0%, #F5C86B 55%, #EAB308 100%)',
                color: '#09090B',
                boxShadow: '0 10px 28px -10px rgba(245, 200, 107, 0.75)',
              }}
            >
              Cheers to 2027 · Start Watching
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default NewYearPopup;
