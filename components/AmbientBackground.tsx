import React, { Suspense, lazy } from 'react';
import { useBrand } from './BrandContext';
import { ViewType } from '../types';
import { useDevice } from '../hooks/useDevice';

// WebGL is opt-in, so keep three.js out of the initial bundle entirely.
const ThreeMoviesBackground = lazy(() => import('./ThreeMoviesBackground'));

interface AmbientBackgroundProps {
  currentView?: ViewType;
  isCategoryView?: boolean;
}

/**
 * A deliberately cheap, editorial background. Everything here is a static
 * gradient or a single GPU transform — no full-screen blur, no per-frame
 * JavaScript, and no WebGL unless the viewer explicitly opts in.
 */
const CinematicBackground: React.FC<{ animated: boolean }> = ({ animated }) => {
  const { bgQuality } = useBrand();
  const { isLowEnd, isMobile, isTV } = useDevice();
  // Depth layers are just gradients, so they stay on even in Performance mode.
  // Only their slow transform animation is gated by the quality setting.
  const rich = !isLowEnd && !isMobile && !isTV;
  const animateOrbs = rich && bgQuality !== 'Performance';

  // Read the live theme variable rather than the brand palette. The variable
  // is updated by BrandContext for both user themes and device overrides.
  const theme = 'var(--fluid-theme, #8B5CF6)';
  const themeGlow = (percent: number) => `color-mix(in srgb, ${theme} ${percent}%, transparent)`;
  const themeLight = (percent: number) => `color-mix(in srgb, ${theme} ${percent}%, #ffffff)`;

  return (
    <div className="fixed inset-0 z-[-1] pointer-events-none overflow-hidden bg-[#050509]" id="cinematic-background">
      <div
        className="absolute inset-0"
        style={{
          background: [
            `radial-gradient(130% 92% at 4% -12%, ${themeGlow(44)} 0%, ${themeGlow(14)} 38%, transparent 72%)`,
            `radial-gradient(115% 82% at 100% -2%, ${themeLight(58)} 0%, ${themeGlow(20)} 36%, transparent 70%)`,
            `radial-gradient(140% 105% at 50% 118%, ${themeGlow(30)} 0%, transparent 74%)`,
            'linear-gradient(180deg, #080711 0%, #050509 58%, #030306 100%)',
          ].join(', '),
        }}
      />

      {rich && (
        <>
          {/* Soft theme-lit orbs. Pure gradients and transform-only motion. */}
          <div
            className="cinematic-orb cinematic-orb-a"
            style={{
              background: `radial-gradient(circle, ${themeGlow(52)} 0%, ${themeGlow(16)} 44%, transparent 72%)`,
              animation: animateOrbs ? undefined : 'none',
            }}
          />
          <div
            className="cinematic-orb cinematic-orb-b"
            style={{
              background: `radial-gradient(circle, ${themeLight(42)} 0%, ${themeGlow(18)} 46%, transparent 74%)`,
              animation: animateOrbs ? undefined : 'none',
            }}
          />
          <div
            className="absolute left-[8%] right-[8%] top-[38%] h-px opacity-35"
            style={{ background: `linear-gradient(90deg, transparent, ${themeGlow(75)}, transparent)` }}
          />
        </>
      )}

      {/* Thin light rails give the page depth without expensive blur layers. */}
      <div
        className="absolute -left-[12%] top-[16%] h-px w-[78%] origin-left rotate-[-12deg] opacity-50"
        style={{ background: `linear-gradient(90deg, transparent, ${themeGlow(68)}, transparent)` }}
      />
      <div
        className="absolute -right-[18%] top-[44%] h-px w-[70%] origin-right rotate-[9deg] opacity-40"
        style={{ background: `linear-gradient(90deg, transparent, ${themeLight(46)}, transparent)` }}
      />
      <div
        className="absolute bottom-[22%] left-[18%] h-px w-[52%] origin-left rotate-[4deg] opacity-25"
        style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.32), transparent)' }}
      />

      <div
        className="absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.14) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.14) 1px, transparent 1px)',
          backgroundSize: '96px 96px',
          maskImage: 'linear-gradient(to bottom, black 0%, transparent 72%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 0%, transparent 72%)',
        }}
      />

      {rich && (
        <div
          className="absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.35) 0.6px, transparent 0.7px)',
            backgroundSize: '8px 8px',
            maskImage: 'linear-gradient(to bottom, black 0%, transparent 68%)',
            WebkitMaskImage: 'linear-gradient(to bottom, black 0%, transparent 68%)',
          }}
        />
      )}

      {animated && <div className="ambient-sheen" />}

      <div
        className="absolute inset-x-0 bottom-0 h-[58%]"
        style={{ background: 'linear-gradient(to bottom, transparent 0%, rgba(3,3,6,0.92) 100%)' }}
      />
    </div>
  );
};

const AmbientBackground: React.FC<AmbientBackgroundProps> = ({ currentView, isCategoryView }) => {
  const { experimentalEffects, reducedMotion } = useBrand();
  const { isMobile, isTV, isLowEnd } = useDevice();

  const canUse3D =
    experimentalEffects &&
    !reducedMotion &&
    !isLowEnd &&
    (currentView === 'Movies' ||
      currentView === 'TV Shows' ||
      currentView === 'Anime' ||
      currentView === 'Settings' ||
      currentView === 'My List' ||
      isCategoryView);

  if (canUse3D) {
    return (
      <Suspense fallback={null}>
        <ThreeMoviesBackground />
      </Suspense>
    );
  }

  return (
    <CinematicBackground
      animated={experimentalEffects && !reducedMotion && !isMobile && !isTV && !isLowEnd}
    />
  );
};

export default AmbientBackground;
