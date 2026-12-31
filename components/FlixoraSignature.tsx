import React from 'react';
import { useBrand } from './BrandContext';

const FLIXORA_LOGO = 'https://i.ibb.co/8DFCYwTJ/Flixora.png';

const isNewYearActive = (seasonalTheme: string): boolean => {
  if (seasonalTheme === 'NewYear2027') return true;
  if (seasonalTheme !== 'Auto') return false;
  const now = new Date();
  const m = now.getMonth();
  const d = now.getDate();
  return (m === 11 && d >= 26) || m === 0;
};

const FlixoraSignature: React.FC = () => {
  const { seasonalTheme } = useBrand();
  const showNewYear = isNewYearActive(seasonalTheme);

  return (
    <footer className="w-full py-14 px-6 flex flex-col items-center justify-center gap-4 select-none">
      <div className="liquid-glass-pill px-8 py-3.5 rounded-full flex items-center gap-4 animate-gentle-float">
        <span className="text-xs font-semibold tracking-[0.18em] uppercase text-white/55">
          Made with <span className="text-[var(--fluid-theme,#F5C86B)]">♥</span>
        </span>
        <span className="h-5 w-px bg-white/15" aria-hidden="true" />
        <img
          src={FLIXORA_LOGO}
          alt="Flixora"
          className="h-7 w-auto object-contain drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)]"
        />
        {showNewYear && (
          <>
            <span className="h-5 w-px bg-white/15 hidden sm:block" aria-hidden="true" />
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.22em] uppercase ny-badge-2027">
              ✦ 2027 Edition
            </span>
          </>
        )}
      </div>
      {showNewYear && (
        <p className="text-[11px] font-medium tracking-[0.24em] uppercase text-amber-200/50">
          Happy New Year 2027 · Ad-Free Cinema
        </p>
      )}
    </footer>
  );
};

export default FlixoraSignature;
