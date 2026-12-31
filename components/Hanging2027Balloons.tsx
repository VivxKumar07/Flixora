import React from 'react';
import { motion as m } from 'framer-motion';

const motion = m as any;

export interface FoilBalloonDigitProps {
  digit: '2' | '0' | '6' | '7';
  size?: number;
  variant?: 'gold' | 'champagne' | 'rose' | 'silver';
  className?: string;
}

const PALETTES = {
  gold: {
    highlight: '#FFFBEB',
    bright: '#FFE484',
    mid: '#F2B93B',
    deep: '#B97810',
    crease: '#7D4E03',
    outline: '#5E3802',
    rim: '#FFF1B8',
  },
  champagne: {
    highlight: '#FFFFFF',
    bright: '#FEF08A',
    mid: '#EFC254',
    deep: '#AE761A',
    crease: '#764C09',
    outline: '#523404',
    rim: '#FEF9C3',
  },
  rose: {
    highlight: '#FFF5F5',
    bright: '#FBC2B5',
    mid: '#E08E7F',
    deep: '#A35449',
    crease: '#6B3129',
    outline: '#4A1F1A',
    rim: '#FFE4E0',
  },
  silver: {
    highlight: '#FFFFFF',
    bright: '#F1F5F9',
    mid: '#CBD5E1',
    deep: '#64748B',
    crease: '#334155',
    outline: '#1E293B',
    rim: '#F8FAFC',
  },
};

/**
 * Plump, glossy, crinkly 3D metallic Mylar foil balloon digit.
 * Inspired by Google's New Year's Eve 2026->2027 inflated gold foil numerals:
 * thick rounded cushions, warm bronze bevel edges, inner crease shading,
 * and crisp double specular highlights.
 */
export const FoilBalloonDigit: React.FC<FoilBalloonDigitProps> = ({
  digit,
  size = 66,
  variant = 'gold',
  className = '',
}) => {
  const uid = React.useId().replace(/:/g, '');
  const p = PALETTES[variant];

  const renderGlyph = (stroke: string, strokeWidth: number, opacity = 1) => {
    const common = {
      fill: 'none',
      stroke,
      strokeWidth,
      strokeLinecap: 'round' as const,
      strokeLinejoin: 'round' as const,
      opacity,
    };
    switch (digit) {
      case '2':
        return (
          <path
            d="M22 39 C22 18, 78 16, 78 40 C78 60, 48 68, 25 91 L80 91"
            {...common}
          />
        );
      case '0':
        return <ellipse cx="50" cy="60" rx="28" ry="38" {...common} />;
      case '6':
        return (
          <path
            d="M68 24 C42 20, 22 42, 22 68 C22 92, 42 100, 56 98 C74 96, 80 82, 78 68 C75 52, 55 48, 38 56 C29 60, 24 68, 23 74"
            {...common}
          />
        );
      case '7':
        return <path d="M20 26 L80 26 L44 96" {...common} />;
    }
  };

  return (
    <svg
      width={size}
      height={size * 1.18}
      viewBox="0 0 100 120"
      className={`overflow-visible select-none ${className}`}
      style={{
        filter:
          'drop-shadow(0 12px 18px rgba(0, 0, 0, 0.58)) drop-shadow(0 0 14px rgba(245, 200, 107, 0.28))',
      }}
    >
      <defs>
        <linearGradient id={`body-${uid}`} x1="12%" y1="0%" x2="88%" y2="100%">
          <stop offset="0%" stopColor={p.highlight} />
          <stop offset="22%" stopColor={p.bright} />
          <stop offset="52%" stopColor={p.mid} />
          <stop offset="80%" stopColor={p.deep} />
          <stop offset="100%" stopColor={p.crease} />
        </linearGradient>
        <linearGradient id={`edge-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={p.deep} />
          <stop offset="50%" stopColor={p.outline} />
          <stop offset="100%" stopColor={p.crease} />
        </linearGradient>
        <linearGradient id={`gloss-${uid}`} x1="15%" y1="0%" x2="75%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="38%" stopColor="#FFFFFF" stopOpacity="0.32" />
          <stop offset="68%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.18" />
        </linearGradient>
      </defs>

      {/* Small inflation tab at top center */}
      <path
        d="M45 9 L46 2 Q50 0 54 2 L55 9 Z"
        fill={p.deep}
        stroke={p.outline}
        strokeWidth="1.2"
      />

      {/* Deep outer seam/border */}
      {renderGlyph(`url(#edge-${uid})`, 36)}

      {/* Warm bronze cushion underside */}
      <g transform="translate(1.5, 2)">
        {renderGlyph(p.crease, 30, 0.65)}
      </g>

      {/* Main inflated plump metallic gold body */}
      {renderGlyph(`url(#body-${uid})`, 29)}

      {/* Soft inner metallic bevel */}
      <g transform="translate(-1.6, -2.2)">
        {renderGlyph(p.rim, 16, 0.55)}
      </g>

      {/* Primary glossy Mylar crease reflection */}
      <g transform="translate(-4.2, -4.5)">
        {renderGlyph(`url(#gloss-${uid})`, 6.5, 0.92)}
      </g>

      {/* Secondary fine white foil glint */}
      <g transform="translate(3.2, 4.2)">
        {renderGlyph('#FFFFFF', 2.4, 0.35)}
      </g>

      {/* Tiny foil crinkle highlight dots */}
      <circle cx="33" cy="28" r="2.2" fill="#FFFFFF" opacity="0.7" />
      <circle cx="67" cy="36" r="1.6" fill="#FFFBEB" opacity="0.55" />
    </svg>
  );
};

interface HangingBalloonSpec {
  digit: '2' | '0' | '7';
  variant: 'gold' | 'champagne' | 'rose' | 'silver';
  threadHeight: number;
  tilt: number;
  swayDuration: number;
  swayDelay: number;
}

const TOP_BALLOONS: HangingBalloonSpec[] = [
  { digit: '2', variant: 'gold', threadHeight: 6, tilt: -5, swayDuration: 4.3, swayDelay: 0 },
  { digit: '0', variant: 'champagne', threadHeight: 11, tilt: 4, swayDuration: 5.0, swayDelay: 0.4 },
  { digit: '2', variant: 'gold', threadHeight: 5, tilt: -3, swayDuration: 4.6, swayDelay: 0.8 },
  { digit: '7', variant: 'champagne', threadHeight: 10, tilt: 5, swayDuration: 5.2, swayDelay: 0.2 },
];

/**
 * Compact top-of-page hanging 2027 foil balloon garland.
 * Sits tight against the top edge so the navbar stays high and crisp
 * while keeping the 2027 balloons large, glossy, and unobstructed.
 */
export const Hanging2027Balloons: React.FC<{ visible?: boolean }> = ({ visible = true }) => {
  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="ny-balloon-stage relative w-full h-[58px] md:h-[68px] pointer-events-none select-none z-[2990] flex justify-center overflow-visible"
    >
      {/* Delicate golden ceiling wire stretching across the top */}
      <div
        className="absolute top-[3px] left-0 right-0 h-px opacity-55"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(245,200,107,0.45) 18%, rgba(254,243,199,0.85) 50%, rgba(245,200,107,0.45) 82%, transparent 100%)',
        }}
      />

      {/* Left flank mini-balloons (desktop) */}
      <div className="hidden lg:flex items-start gap-5 absolute left-[9%] top-0">
        {[
          { h: 26, r: 10, fill: 'radial-gradient(circle at 35% 30%, #FFF9DB, #F5C86B 55%, #9A670A)', d: 0.1 },
          { h: 40, r: 8, fill: 'radial-gradient(circle at 35% 30%, #FFFFFF, #CBD5E1 60%, #475569)', d: 0.7 },
        ].map((mb, i) => (
          <motion.div
            key={`l-${i}`}
            className="flex flex-col items-center origin-top"
            animate={{ rotate: [i % 2 === 0 ? -5 : 4, i % 2 === 0 ? 5 : -4, i % 2 === 0 ? -5 : 4] }}
            transition={{ duration: 4.6 + i * 0.6, repeat: Infinity, ease: 'easeInOut', delay: mb.d }}
          >
            <div
              className="w-[1px] bg-gradient-to-b from-amber-200/80 to-amber-300/35"
              style={{ height: `${mb.h}px` }}
            />
            <div
              className="rounded-full shadow-lg"
              style={{
                width: `${mb.r * 2}px`,
                height: `${mb.r * 2.25}px`,
                background: mb.fill,
                boxShadow: '0 6px 14px rgba(0,0,0,0.45), 0 0 10px rgba(245,200,107,0.3)',
              }}
            />
          </motion.div>
        ))}
      </div>

      {/* Main centered hanging 2027 foil balloons */}
      <div className="flex items-start justify-center gap-2 sm:gap-3.5 md:gap-4 pt-[3px]">
        {TOP_BALLOONS.map((b, idx) => (
          <motion.div
            key={idx}
            initial={{ y: -28, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{
              duration: 0.75,
              delay: 0.08 + idx * 0.08,
              type: 'spring',
              stiffness: 120,
              damping: 14,
            }}
            className="origin-top"
          >
            <motion.div
              className="flex flex-col items-center origin-top"
              animate={{
                rotate: [b.tilt - 2.8, b.tilt + 2.8, b.tilt - 2.8],
                y: [0, -3, 0],
              }}
              transition={{
                duration: b.swayDuration,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: b.swayDelay,
              }}
            >
              {/* Delicate curved hanging thread */}
              <svg
                width="10"
                height={b.threadHeight}
                viewBox={`0 0 10 ${b.threadHeight}`}
                className="overflow-visible -mb-[4px]"
              >
                <path
                  d={`M5 0 Q ${idx % 2 === 0 ? 8 : 2} ${b.threadHeight * 0.55} 5 ${b.threadHeight}`}
                  fill="none"
                  stroke="rgba(253, 230, 138, 0.78)"
                  strokeWidth="1.25"
                />
              </svg>

              <div className="hidden md:block">
                <FoilBalloonDigit digit={b.digit} size={46} variant={b.variant} />
              </div>
              <div className="block md:hidden">
                <FoilBalloonDigit digit={b.digit} size={34} variant={b.variant} />
              </div>
            </motion.div>
          </motion.div>
        ))}
      </div>

      {/* Right flank mini-balloons (desktop) */}
      <div className="hidden lg:flex items-start gap-5 absolute right-[9%] top-0">
        {[
          { h: 38, r: 8, fill: 'radial-gradient(circle at 35% 30%, #FFF1F2, #F4B6A8 58%, #9D4A3F)', d: 0.35 },
          { h: 24, r: 10, fill: 'radial-gradient(circle at 35% 30%, #FFF9DB, #F5C86B 55%, #9A670A)', d: 0.9 },
        ].map((mb, i) => (
          <motion.div
            key={`r-${i}`}
            className="flex flex-col items-center origin-top"
            animate={{ rotate: [i % 2 === 0 ? 4 : -5, i % 2 === 0 ? -4 : 5, i % 2 === 0 ? 4 : -5] }}
            transition={{ duration: 4.9 + i * 0.5, repeat: Infinity, ease: 'easeInOut', delay: mb.d }}
          >
            <div
              className="w-[1px] bg-gradient-to-b from-amber-200/80 to-amber-300/35"
              style={{ height: `${mb.h}px` }}
            />
            <div
              className="rounded-full shadow-lg"
              style={{
                width: `${mb.r * 2}px`,
                height: `${mb.r * 2.25}px`,
                background: mb.fill,
                boxShadow: '0 6px 14px rgba(0,0,0,0.45), 0 0 10px rgba(245,200,107,0.3)',
              }}
            />
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default Hanging2027Balloons;
