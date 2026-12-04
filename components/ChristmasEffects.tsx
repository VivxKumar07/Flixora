import React, { useEffect, useRef } from 'react';
import { useBrand } from './BrandContext';

const resolveIsChristmas = (theme: string): boolean => {
  if (theme === 'Christmas') return true;
  if (theme !== 'Auto') return false;
  const now = new Date();
  const m = now.getMonth();
  return m === 11 || (m === 0 && now.getDate() <= 7);
};

const BULB_COLORS = ['#ef4444', '#22c55e', '#f59e0b', '#38bdf8'];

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

  const bulbCount = 24;

  return (
    <>
      {!reducedMotion && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-[45]"
        />
      )}

      {/* Subtle festive string lights along top edge */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-4 pointer-events-none z-[55] flex items-start justify-between px-2 overflow-hidden opacity-80"
      >
        {Array.from({ length: bulbCount }, (_, i) => {
          const color = BULB_COLORS[i % BULB_COLORS.length];
          return (
            <span
              key={i}
              className="christmas-bulb"
              style={{
                backgroundColor: color,
                boxShadow: `0 0 8px 1px ${color}`,
                animationDelay: `${(i % 4) * 0.55}s`,
              }}
            />
          );
        })}
      </div>
    </>
  );
};

export default ChristmasEffects;
