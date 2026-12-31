import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion as m, AnimatePresence } from 'framer-motion';
import { FoilBalloonDigit } from './Hanging2027Balloons';

const motion = m as any;

/**
 * Refined, cinema-grade New Year 2027 opening animation (~2.25s total).
 * - Crisp champagne-gold premiere spotlight on velvet obsidian.
 * - Sleek inflated Mylar foil "2 0 2 6" where "6" smoothly twists/flips into "7"
 *   with a delicate golden starlight burst and luminous shimmer wave.
 * - Airy "FLIXORA" wordmark glides cleanly beneath with a warm gold accent.
 */
const SplashScreen: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  // 0 (0.00s): Glossy 2026 balloons glide in cleanly
  // 1 (0.62s): "6" performs a silky 3D flip into glossy "7" + starlight burst + FLIXORA glides in
  // 2 (1.35s): Subtle "Happy New Year 2027" rule fades in
  // done (2.25s): Seamless exit to the live homepage
  const [phase, setPhase] = useState(0);

  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    let alive = true;
    const timers = [
      setTimeout(() => alive && setPhase(1), 620),
      setTimeout(() => alive && setPhase(2), 1180),
      setTimeout(() => alive && onCompleteRef.current(), 2250),
    ];
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, []);

  // Delicate radial golden starlight sparks anchored near the flipping digit
  const sparks = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const angle = (Math.PI * 2 * i) / 18 + (i % 2 === 0 ? 0.08 : -0.06);
        const dist = 56 + (i % 4) * 26;
        return {
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist - 8,
          size: 2.5 + (i % 3) * 1.4,
          delay: (i % 5) * 0.03,
          color: i % 3 === 0 ? '#FFFBEB' : i % 3 === 1 ? '#F5C86B' : '#FDE68A',
        };
      }),
    []
  );

  const letters = 'FLIXORA'.split('');

  return (
    <motion.div
      key="splash"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      onClick={() => onCompleteRef.current()}
      className="fixed inset-0 z-[5000] flex flex-col items-center justify-center overflow-hidden cursor-pointer select-none px-4"
      title="Click to skip"
      style={{
        background:
          'radial-gradient(58% 48% at 50% 42%, rgba(245, 200, 107, 0.16) 0%, rgba(16, 14, 24, 0.96) 50%, #050507 100%)',
      }}
    >
      {/* Soft cinema spotlight halo behind the balloons */}
      <motion.div
        initial={{ scale: 0.85, opacity: 0.15 }}
        animate={{
          scale: phase >= 1 ? [0.95, 1.35, 1.18] : 0.95,
          opacity: phase >= 1 ? [0.22, 0.55, 0.3] : 0.18,
        }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        className="absolute w-[320px] h-[320px] sm:w-[460px] sm:h-[460px] rounded-full pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(245, 200, 107, 0.38) 0%, rgba(167, 139, 250, 0.12) 48%, transparent 72%)',
        }}
      />

      {/* Glossy Mylar Foil Year: 2 0 2 [6 -> 7] */}
      <div
        className="relative flex items-center justify-center gap-1 sm:gap-2.5"
        style={{ perspective: '1000px' }}
      >
        {/* Static plump gold digits: 2 0 2 */}
        {(['2', '0', '2'] as const).map((digit, i) => (
          <motion.div
            key={`d-${i}`}
            initial={{ opacity: 0, y: 26, scale: 0.84 }}
            animate={{
              opacity: 1,
              y: phase >= 1 ? [0, -7, 0] : 0,
              scale: 1,
              rotate: i === 0 ? -4 : i === 1 ? 3 : -2,
            }}
            transition={{
              opacity: { duration: 0.42, delay: i * 0.05 },
              scale: { duration: 0.52, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] },
              y: { duration: 0.55, delay: phase >= 1 ? i * 0.04 : 0, ease: [0.22, 1, 0.36, 1] },
            }}
          >
            <div className="hidden sm:block">
              <FoilBalloonDigit
                digit={digit}
                size={88}
                variant={i === 1 ? 'champagne' : 'gold'}
              />
            </div>
            <div className="block sm:hidden">
              <FoilBalloonDigit
                digit={digit}
                size={58}
                variant={i === 1 ? 'champagne' : 'gold'}
              />
            </div>
          </motion.div>
        ))}

        {/* Final digit slot: 6 smoothly flips into glossy gold 7 */}
        <div className="relative flex items-center justify-center w-[62px] sm:w-[92px] h-[72px] sm:h-[108px]">
          {/* Delicate radial sparkle burst centered on the 6 -> 7 flip */}
          {phase >= 1 &&
            sparks.map((s, idx) => (
              <motion.span
                key={`sp-${idx}`}
                aria-hidden="true"
                initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
                animate={{
                  opacity: [0, 1, 0],
                  scale: [0.2, 1.15, 0],
                  x: s.x,
                  y: s.y,
                }}
                transition={{
                  duration: 0.78,
                  delay: s.delay,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="pointer-events-none rounded-full"
                style={{
                  position: 'absolute',
                  width: `${s.size}px`,
                  height: `${s.size}px`,
                  backgroundColor: s.color,
                  boxShadow: `0 0 8px ${s.color}`,
                }}
              />
            ))}

          <AnimatePresence mode="wait">
            {phase === 0 ? (
              <motion.div
                key="digit-6"
                initial={{ opacity: 0, y: 26, scale: 0.84, rotate: 5 }}
                animate={{ opacity: 1, y: 0, scale: 1, rotate: 5 }}
                exit={{
                  opacity: 0,
                  rotateX: 90,
                  scale: 0.78,
                  y: -14,
                  filter: 'brightness(1.8)',
                }}
                transition={{ duration: 0.28, ease: [0.4, 0, 0.2, 1] }}
                style={{ transformStyle: 'preserve-3d' }}
              >
                <div className="hidden sm:block">
                  <FoilBalloonDigit digit="6" size={88} variant="silver" />
                </div>
                <div className="block sm:hidden">
                  <FoilBalloonDigit digit="6" size={58} variant="silver" />
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="digit-7"
                initial={{ opacity: 0, rotateX: -90, scale: 0.72, y: 18 }}
                animate={{ opacity: 1, rotateX: 0, scale: [0.72, 1.12, 1], y: [18, -10, 0], rotate: 4 }}
                transition={{ type: 'spring', stiffness: 210, damping: 14 }}
                style={{ transformStyle: 'preserve-3d' }}
              >
                <div className="hidden sm:block">
                  <FoilBalloonDigit digit="7" size={92} variant="champagne" />
                </div>
                <div className="block sm:hidden">
                  <FoilBalloonDigit digit="7" size={60} variant="champagne" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Sleek Flixora wordmark gliding smoothly beneath */}
      <div className="flex items-center justify-center mt-6 sm:mt-8" style={{ gap: '0.12em' }}>
        {letters.map((char, i) => {
          const isOra = i >= 4;
          return (
            <motion.span
              key={i}
              initial={{ opacity: 0, y: 14 }}
              animate={phase >= 1 ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
              transition={{
                duration: 0.42,
                delay: phase >= 1 ? 0.08 + i * 0.032 : 0,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="font-extrabold uppercase leading-none"
              style={{
                fontSize: 'clamp(1.7rem, 4vw, 2.75rem)',
                fontFamily: '"Poppins", sans-serif',
                letterSpacing: '0.16em',
                color: isOra ? '#F5C86B' : '#FFFFFF',
                textShadow: isOra
                  ? '0 0 18px rgba(245, 200, 107, 0.6)'
                  : '0 4px 16px rgba(0, 0, 0, 0.55)',
              }}
            >
              {char}
            </motion.span>
          );
        })}
      </div>

      {/* Delicate hairline divider + Happy New Year caption */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={phase >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        className="mt-4 flex items-center gap-3"
      >
        <span className="w-8 sm:w-12 h-px bg-gradient-to-r from-transparent to-amber-300/60" />
        <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.34em] ny-badge-2027">
          Happy New Year
        </span>
        <span className="w-8 sm:w-12 h-px bg-gradient-to-l from-transparent to-amber-300/60" />
      </motion.div>

      <span className="absolute bottom-6 text-[10px] font-medium uppercase tracking-[0.26em] text-white/25">
        Click to skip
      </span>
    </motion.div>
  );
};

export default SplashScreen;
