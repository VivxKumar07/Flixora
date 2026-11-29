import React from 'react';

const FLIXORA_LOGO = 'https://i.ibb.co/8DFCYwTJ/Flixora.png';

const FlixoraSignature: React.FC = () => {
  return (
    <footer className="w-full py-14 px-6 flex items-center justify-center select-none">
      <div className="liquid-glass-pill px-8 py-3.5 rounded-full flex items-center gap-4 animate-gentle-float">
        <span className="text-xs font-semibold tracking-[0.18em] uppercase text-white/55">
          Made with <span className="text-[var(--fluid-theme, #8B5CF6)]">♥</span>
        </span>
        <span className="h-5 w-px bg-white/15" aria-hidden="true" />
        <img
          src={FLIXORA_LOGO}
          alt="Flixora"
          className="h-7 w-auto object-contain drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)]"
        />
      </div>
    </footer>
  );
};

export default FlixoraSignature;
