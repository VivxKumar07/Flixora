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

export const ChristmasEffects: React.FC<{ hidden?: boolean }> = ({ hidden = false }) => {
  const { seasonalTheme, reducedMotion } = useBrand();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isChristmas = resolveIsChristmas(seasonalTheme) && !hidden;

  useEffect(() => {
    if (!isChristmas || reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const isMobile = width < 768;
    const count = isMobile ? 32 : 58;

    const flakes = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 2.2 + 0.9,
      speedY: Math.random() * 0.65 + 0.35,
      speedX: (Math.random() - 0.5) * 0.35,
      opacity: Math.random() * 0.45 + 0.25,
      phase: Math.random() * Math.PI * 2,
    }));

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const draw = () => {
      if (document.hidden) {
        animationId = requestAnimationFrame(draw);
        return;
      }

      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.phase += 0.015;
        f.y += f.speedY;
        f.x += f.speedX + Math.sin(f.phase) * 0.25;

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
      animationId = requestAnimationFrame(draw);
    };

    animationId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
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
    // Quadratic bezier Y at t=0.3 or 0.7 from (0,2) -> (60,24) -> (120,2)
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
