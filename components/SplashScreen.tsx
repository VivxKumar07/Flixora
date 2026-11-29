import React, { useState, useEffect, useRef, memo } from 'react';
import { motion as m, AnimatePresence } from 'framer-motion';

const motion = m as any;

// ─── Device detection — module level ─────────────────────────────────────────
const IS_MOBILE  = typeof window !== 'undefined' && window.innerWidth < 768;
const IS_LOW_END = IS_MOBILE && typeof navigator !== 'undefined' && (navigator.hardwareConcurrency ?? 4) <= 4;

// ─── Clapperboard ────────────────────────────────────────────────────────────
const Clapperboard: React.FC<{ snapped: boolean }> = memo(({ snapped }) => (
  <div className="absolute inset-0 flex items-center justify-center">
    {/* Body */}
    <div
      className="absolute"
      style={{
        left: 'calc(50% - 118px)', top: 'calc(50% - 42px)',
        width: 236, height: 158,
        backgroundColor: '#0f0f0f',
        border: '1.5px solid #2c2c2c',
        borderRadius: 4,
      }}
    />

    {/* Clap bar */}
    <motion.div
      initial={{ rotate: -28 }}
      animate={{ rotate: snapped ? 0 : -28 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="absolute z-30 overflow-hidden"
      style={{
        left: 'calc(50% - 118px)', top: 'calc(50% - 90px)',
        width: 236, height: 50,
        backgroundColor: '#1a1a1a',
        border: '1.5px solid #363636',
        borderRadius: '3px 3px 0 0',
        transformOrigin: 'bottom left',
      }}
    >
      <div className="absolute inset-0 flex overflow-hidden">
        {[...Array(9)].map((_, i) => (
          <div
            key={i}
            style={{
              flex: 1, height: '100%',
              transform: 'skewX(-20deg)',
              backgroundColor: i % 2 === 0 ? '#ffffff' : '#000000',
              opacity: i % 2 === 0 ? 0.88 : 0.72,
            }}
          />
        ))}
      </div>
    </motion.div>
  </div>
));
Clapperboard.displayName = 'Clapperboard';

// ─── Main SplashScreen ────────────────────────────────────────────────────────
const SplashScreen: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const [scene, setScene] = useState(1);
  const words = 'FLIXORA'.split('');

  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);

  useEffect(() => {
    let alive = true;
    const t = [
      setTimeout(() => alive && setScene(2), 250),
      setTimeout(() => alive && setScene(3), 500),
      setTimeout(() => alive && setScene(4), 650),
      setTimeout(() => alive && setScene(5), 950),
      setTimeout(() => alive && setScene(6), 1250),
      setTimeout(() => alive && onCompleteRef.current(), 1850),
    ];
    return () => { alive = false; t.forEach(clearTimeout); };
  }, []);

  const PRI = '#8B5CF6';
  const SEC = '#06B6D4';

  const STEM_W        = 52;
  const STEM_H        = 245;
  const BAR_H         = 52;
  const TOP_BAR_W     = 128;
  const MID_BAR_W     = 80;
  const STEM_X_OFFSET = -88;
  const STEM_Y_OFFSET = -122;
  const BAR_LEFT_X    = STEM_X_OFFSET + STEM_W - 1;

  const GLOW    = IS_LOW_END ? 4 : 5;
  const glowing = scene >= GLOW;
  const glowT   = { duration: IS_LOW_END ? 0.5 : 1.1 };

  return (
    <motion.div
      key="splash"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      onClick={() => onCompleteRef.current()}
      className="fixed inset-0 z-[5000] flex items-center justify-center overflow-hidden cursor-pointer"
      title="Click to skip"
      style={{ backgroundColor: '#000000', touchAction: 'none', willChange: 'opacity' }}
    >
      <div className="relative flex flex-col items-center">
        <div
          className="relative scale-[0.52] sm:scale-[0.65] md:scale-[0.82] lg:scale-100 origin-center"
          style={{ perspective: '1000px' }}
        >
          <div className="relative w-[500px] h-[500px] flex items-center justify-center">
            <AnimatePresence>
              {scene <= 2 && (
                <motion.div
                  key="clapper"
                  initial={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.88, y: 12 }}
                  transition={{ duration: 0.38, ease: 'easeIn' }}
                  className="absolute inset-0"
                >
                  <Clapperboard snapped={scene >= 2} />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Top crossbar */}
            <motion.div
              initial={{ opacity: 0, scaleX: 0 }}
              animate={scene >= 3 ? { opacity: 1, scaleX: 1 } : { opacity: 0, scaleX: 0 }}
              transition={{ duration: 1.0, ease: [0.22, 1, 0.36, 1] }}
              className="absolute z-30 origin-left overflow-hidden"
              style={{
                left:            `calc(50% + ${BAR_LEFT_X}px)`,
                top:             `calc(50% + ${STEM_Y_OFFSET}px)`,
                width:           TOP_BAR_W,
                height:          BAR_H,
                backgroundColor: PRI,
                willChange:      'transform, opacity',
              }}
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: glowing ? 1 : 0 }}
                transition={glowT}
                className="absolute inset-0 z-[-1]"
                style={{ boxShadow: `0 0 28px 8px ${PRI}88, 0 0 52px 14px ${PRI}33` }}
              />
            </motion.div>

            {/* Mid crossbar */}
            <motion.div
              initial={{ opacity: 0, scaleX: 0 }}
              animate={scene >= 3 ? { opacity: 1, scaleX: 1 } : { opacity: 0, scaleX: 0 }}
              transition={{ duration: 1.0, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="absolute z-20 origin-left overflow-hidden"
              style={{
                left:            `calc(50% + ${BAR_LEFT_X}px)`,
                top:             `calc(50% + ${STEM_Y_OFFSET + BAR_H + 66}px)`,
                width:           MID_BAR_W,
                height:          BAR_H,
                backgroundColor: SEC,
                willChange:      'transform, opacity',
              }}
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: glowing ? 1 : 0 }}
                transition={glowT}
                className="absolute inset-0 z-[-1]"
                style={{ boxShadow: `0 0 24px 6px ${SEC}88, 0 0 44px 12px ${SEC}33` }}
              />
            </motion.div>

            {/* Vertical stem */}
            <div
              className="absolute z-40"
              style={{
                left:   `calc(50% + ${STEM_X_OFFSET}px)`,
                top:    `calc(50% + ${STEM_Y_OFFSET}px)`,
                width:  STEM_W,
                height: STEM_H,
              }}
            >
              <AnimatePresence>
                {scene >= 4 && (
                  <motion.div
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{ duration: IS_LOW_END ? 0.7 : 1.05, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 origin-top"
                    style={{ border: `3px solid ${PRI}` }}
                  />
                )}
              </AnimatePresence>

              <AnimatePresence>
                {scene >= GLOW && (
                  <motion.div
                    initial={{ scaleY: 0, opacity: 0 }}
                    animate={{ scaleY: 1, opacity: 1 }}
                    transition={{ duration: IS_LOW_END ? 0.7 : 1.05, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 origin-top"
                    style={{ background: `linear-gradient(to bottom, ${PRI}, ${SEC})` }}
                  />
                )}
              </AnimatePresence>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: glowing ? 1 : 0 }}
                transition={glowT}
                className="absolute inset-0 z-[-1]"
                style={{ boxShadow: `0 0 32px 10px ${PRI}88, 0 0 62px 18px ${PRI}33` }}
              />
            </div>
          </div>
        </div>

        {/* FLIXORA text */}
        <div
          className="flex items-center justify-center translate-y-[-2rem]"
          style={{ marginTop: '0', gap: '0.04em' }}
        >
          {words.map((char, i) => {
            const isOra = i >= 4;
            return (
              <motion.span
                key={i}
                initial={{ opacity: 0, y: 14 }}
                animate={scene >= 6 ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
                transition={{
                  duration: IS_LOW_END ? 0.4 : 0.65,
                  delay:    scene >= 6 ? i * (IS_LOW_END ? 0.04 : 0.07) : 0,
                  ease:     [0.22, 1, 0.36, 1],
                }}
                style={{
                  fontSize:      'clamp(2.8rem, 7vw, 5rem)',
                  fontWeight:    700,
                  letterSpacing: '-0.02em',
                  lineHeight:    1,
                  color:         isOra ? PRI : '#ffffff',
                  textShadow:    isOra
                    ? `0 0 16px ${PRI}99, 0 0 36px ${PRI}44`
                    : '0 0 8px rgba(255,255,255,0.07)',
                  textTransform: 'uppercase' as const,
                  fontFamily:    '"Poppins", sans-serif',
                  WebkitTextStroke: '1px transparent', // This slightly rounds/softens the edges in some engines
                  paintOrder: 'stroke fill',
                }}
              >
                {char}
              </motion.span>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
};

export default SplashScreen;