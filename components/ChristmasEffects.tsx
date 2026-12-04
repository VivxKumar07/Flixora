import React, { useEffect, useRef } from 'react';
import { useBrand } from './BrandContext';

const resolveIsChristmas = (theme: string): boolean => {
  if (theme === 'Christmas') return true;
  if (theme !== 'Auto') return false;
  const now = new Date();
  const m = now.getMonth();
  return m === 11 || (m === 0 && now.getDate() <= 7);
};

const BULB_COLORS = ['#ef4444', '#22c55e', '#f59e0b', '#38bdf8', '#ec4899'];

interface SurfaceRect {
  el: Element;
  left: number;
  right: number;
  top: number;
}

interface SettledFlake {
  el: Element;
  offsetX: number;
  offsetY: number;
  r: number;
  alpha: number;
  life: number;
  maxLife: number;
}

export const ChristmasEffects: React.FC<{ hidden?: boolean }> = ({ hidden = false }) => {
  const { seasonalTheme, reducedMotion } = useBrand();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isMobile, setIsMobile] = React.useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isChristmas = resolveIsChristmas(seasonalTheme) && !hidden && !isMobile;

  useEffect(() => {
    if (!isChristmas || reducedMotion) {
      document.documentElement.style.removeProperty('--snow-depth');
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const isMobile = width < 768;
    const count = isMobile ? 40 : 72;

    const flakes = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 2.2 + 0.9,
      speedY: Math.random() * 0.7 + 0.4,
      speedX: (Math.random() - 0.5) * 0.35,
      opacity: Math.random() * 0.5 + 0.3,
      phase: Math.random() * Math.PI * 2,
    }));

    const settled: SettledFlake[] = [];
    let surfaces: SurfaceRect[] = [];
    let snowDepth = 0;
    let frameCount = 0;

    const refreshSurfaces = () => {
      const nodes = document.querySelectorAll('.liquid-glass-card, .liquid-glass-pill, .liquid-glass');
      const next: SurfaceRect[] = [];
      for (let i = 0; i < nodes.length && next.length < 48; i++) {
        const el = nodes[i];
        const rect = el.getBoundingClientRect();
        if (
          rect.width > 40 &&
          rect.height > 20 &&
          rect.top > 12 &&
          rect.top < height - 10 &&
          rect.right > 0 &&
          rect.left < width
        ) {
          next.push({ el, left: rect.left, right: rect.right, top: rect.top });
        }
      }
      surfaces = next;
    };

    refreshSurfaces();

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      refreshSurfaces();
    };
    const handleScroll = () => {
      refreshSurfaces();
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, { passive: true });

    const draw = () => {
      if (document.hidden) {
        animationId = requestAnimationFrame(draw);
        return;
      }

      frameCount++;
      if (frameCount % 30 === 0) {
        refreshSurfaces();
        if (snowDepth < 1) {
          snowDepth = Math.min(1, snowDepth + 0.025);
          document.documentElement.style.setProperty('--snow-depth', snowDepth.toFixed(3));
        }
      }

      ctx.clearRect(0, 0, width, height);

      // Update & draw falling snowflakes
      for (const f of flakes) {
        f.phase += 0.015;
        f.y += f.speedY;
        f.x += f.speedX + Math.sin(f.phase) * 0.25;

        // Check if flake lands on a real card/pill top edge
        if (settled.length < 180) {
          for (let s = 0; s < surfaces.length; s++) {
            const surf = surfaces[s];
            if (
              f.y >= surf.top - 1.5 &&
              f.y <= surf.top + 3.5 &&
              f.x >= surf.left + 8 &&
              f.x <= surf.right - 8 &&
              Math.random() < 0.45
            ) {
              settled.push({
                el: surf.el,
                offsetX: f.x - surf.left,
                offsetY: Math.random() * 2 - 1,
                r: Math.min(2.6, f.r + 0.4),
                alpha: Math.min(0.95, f.opacity + 0.3),
                life: 0,
                maxLife: 240 + Math.random() * 180,
              });
              // Respawn falling flake at top
              f.y = -6;
              f.x = Math.random() * width;
              break;
            }
          }
        }

        if (f.y > height + 6) {
          f.y = -6;
          f.x = Math.random() * width;
        }
        if (f.x > width + 6) f.x = -6;
        if (f.x < -6) f.x = width + 6;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(240, 249, 255, ${f.opacity})`;
        ctx.fill();
      }

      // Draw & age settled snow sitting on card/pill surfaces
      for (let i = settled.length - 1; i >= 0; i--) {
        const sf = settled[i];
        sf.life++;
        if (sf.life >= sf.maxLife) {
          settled.splice(i, 1);
          continue;
        }

        const rect = sf.el.getBoundingClientRect();
        if (rect.width === 0 || rect.top > height || rect.bottom < 0) {
          settled.splice(i, 1);
          continue;
        }

        const fade = sf.life > sf.maxLife * 0.75
          ? 1 - (sf.life - sf.maxLife * 0.75) / (sf.maxLife * 0.25)
          : 1;

        const sx = rect.left + sf.offsetX;
        const sy = rect.top + sf.offsetY;

        ctx.beginPath();
        ctx.ellipse(sx, sy, sf.r * 1.4, sf.r * 0.85, 0, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(248, 252, 255, ${sf.alpha * fade})`;
        ctx.fill();
      }

      animationId = requestAnimationFrame(draw);
    };

    animationId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll);
      document.documentElement.style.removeProperty('--snow-depth');
    };
  }, [isChristmas, reducedMotion]);

  if (!isChristmas) return null;

  // Build scalloped wire + hanging bulbs across a 1200px viewBox
  const swags = 10;
  const swagWidth = 1200 / swags;
  const wirePath = Array.from({ length: swags }, (_, i) => {
    const x0 = i * swagWidth;
    const xMid = x0 + swagWidth / 2;
    const x1 = x0 + swagWidth;
    return `${i === 0 ? `M ${x0} 2` : ''} Q ${xMid} 24 ${x1} 2`;
  }).join(' ');

  const bulbs = Array.from({ length: swags * 2 }, (_, i) => {
    const swagIdx = Math.floor(i / 2);
    const t = i % 2 === 0 ? 0.3 : 0.7;
    const x = swagIdx * swagWidth + swagWidth * t;
    const y = 2 * (1 - t) * (1 - t) * 2 + 2 * (1 - t) * t * 24 + t * t * 2;
    return { x, y, color: BULB_COLORS[i % BULB_COLORS.length], delay: (i % 5) * 0.45 };
  });

  return (
    <>
      {!reducedMotion && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-[45]"
        />
      )}

      {/* Hanging Christmas string lights garland */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-10 pointer-events-none z-[55] overflow-hidden"
      >
        <svg
          viewBox="0 0 1200 42"
          preserveAspectRatio="none"
          className="w-full h-10 overflow-visible"
        >
          <path
            d={wirePath}
            fill="none"
            stroke="rgba(34, 60, 44, 0.9)"
            strokeWidth="2.2"
          />
          {bulbs.map((b, idx) => (
            <g key={idx}>
              <line
                x1={b.x}
                y1={b.y}
                x2={b.x}
                y2={b.y + 4}
                stroke="rgba(34, 60, 44, 0.95)"
                strokeWidth="1.6"
              />
              <rect
                x={b.x - 2.2}
                y={b.y + 3.5}
                width="4.4"
                height="3.2"
                rx="1"
                fill="#1f2937"
              />
              <ellipse
                cx={b.x}
                cy={b.y + 11}
                rx="4.2"
                ry="6"
                fill={b.color}
                className="christmas-bulb-svg"
                style={{
                  filter: `drop-shadow(0 0 6px ${b.color})`,
                  animationDelay: `${b.delay}s`,
                }}
              />
            </g>
          ))}
        </svg>
      </div>
    </>
  );
};

export default ChristmasEffects;
