import React, { useEffect, useRef } from 'react';
import { useBrand } from './BrandContext';

const resolveIsNewYear2027 = (theme: string): boolean => {
  if (theme === 'NewYear2027') return true;
  if (theme !== 'Auto') return false;
  const now = new Date();
  const m = now.getMonth();
  const d = now.getDate();
  return (m === 11 && d >= 26) || m === 0;
};

const SPARK_PALETTES = [
  ['#F5C86B', '#FDE68A', '#FFFBEB'], // Champagne Gold
  ['#E2E8F0', '#F8FAFC', '#C4B5FD'], // Starlight Silver & Lavender
  ['#F4A6A6', '#F5C86B', '#FFF7ED'], // Rose Gold & Warm Pearl
  ['#93C5FD', '#E0F2FE', '#F5C86B'], // Midnight Ice & Gold
];

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  gravity: number;
}

interface TwinkleStar {
  x: number;
  y: number;
  r: number;
  speedY: number;
  speedX: number;
  opacity: number;
  phase: number;
  color: string;
}

export const NewYearEffects: React.FC<{ hidden?: boolean }> = ({ hidden = false }) => {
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

  const isNewYear = resolveIsNewYear2027(seasonalTheme) && !hidden && !isMobile;

  useEffect(() => {
    if (!isNewYear || reducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const dustColors = ['#F5C86B', '#FDE68A', '#F8FAFC', '#C4B5FD'];
    const dustCount = 46;

    const dust: TwinkleStar[] = Array.from({ length: dustCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.9 + 0.7,
      speedY: -(Math.random() * 0.38 + 0.14), // Rising like champagne bubbles
      speedX: (Math.random() - 0.5) * 0.18,
      opacity: Math.random() * 0.48 + 0.2,
      phase: Math.random() * Math.PI * 2,
      color: dustColors[Math.floor(Math.random() * dustColors.length)],
    }));

    const sparks: SparkParticle[] = [];
    let nextBurstIn = 90; // ~1.5s before first subtle burst

    const spawnFireworkBurst = () => {
      // Keep bursts gently framed toward upper left/right flanks so center content stays clear
      const side = Math.random() < 0.5 ? 0 : 1;
      const cx =
        side === 0
          ? width * (0.08 + Math.random() * 0.2)
          : width * (0.72 + Math.random() * 0.2);
      const cy = height * (0.1 + Math.random() * 0.22);
      const palette = SPARK_PALETTES[Math.floor(Math.random() * SPARK_PALETTES.length)];
      const count = 20 + Math.floor(Math.random() * 12);

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
        const speed = 1.0 + Math.random() * 2.1;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 1.2 + Math.random() * 1.2,
          color: palette[Math.floor(Math.random() * palette.length)],
          alpha: 0.72,
          decay: 0.011 + Math.random() * 0.008,
          gravity: 0.022,
        });
      }
    };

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

      // Draw rising champagne stardust
      for (const p of dust) {
        p.phase += 0.028;
        p.y += p.speedY;
        p.x += p.speedX + Math.sin(p.phase * 0.5) * 0.12;

        if (p.y < -8) {
          p.y = height + 8;
          p.x = Math.random() * width;
        }
        if (p.x > width + 8) p.x = -8;
        if (p.x < -8) p.x = width + 8;

        const twinkle = 0.55 + Math.sin(p.phase) * 0.45;
        ctx.globalAlpha = p.opacity * twinkle;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Periodically trigger subtle minimalist fireworks bursts
      nextBurstIn--;
      if (nextBurstIn <= 0 && sparks.length < 90) {
        spawnFireworkBurst();
        nextBurstIn = 140 + Math.floor(Math.random() * 140);
      }

      // Update & draw firework spark trails
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        const prevX = s.x;
        const prevY = s.y;
        s.x += s.vx;
        s.y += s.vy;
        s.vy += s.gravity;
        s.vx *= 0.985;
        s.vy *= 0.985;
        s.alpha -= s.decay;

        if (s.alpha <= 0) {
          sparks.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = s.alpha * 0.6;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size * 0.85;
        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();

        ctx.globalAlpha = s.alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      animationId = requestAnimationFrame(draw);
    };

    animationId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
    };
  }, [isNewYear, reducedMotion]);

  if (!isNewYear) return null;

  return (
    <>
      {!reducedMotion && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-[45]"
        />
      )}

      {/* Sleek champagne-gold New Year 2027 top shimmer hairline */}
      <div
        aria-hidden="true"
        className="ny-top-ribbon fixed top-0 left-0 right-0 h-[2px] pointer-events-none z-[55]"
      />
    </>
  );
};

export default NewYearEffects;
