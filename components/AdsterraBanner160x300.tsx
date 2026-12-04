import React, { useEffect, useRef } from 'react';

const BANNER_SRC = 'https://bancadeltempoidea.org/22/f6f3d1496a245c84130905c8583f5d2c';

export const AdsterraBanner160x300: React.FC<{ className?: string }> = ({ className = '' }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    (window as any).atOptions = {
      key: 'f6f3d1496a245c84130905c8583f5d2c',
      format: 'iframe',
      height: 300,
      width: 160,
      params: {},
    };

    const script = document.createElement('script');
    script.setAttribute('data-cfasync', 'false');
    script.src = BANNER_SRC;
    container.appendChild(script);

    return () => {
      container.innerHTML = '';
    };
  }, []);

  return (
    <div className={`flex justify-center my-4 ${className}`}>
      <div
        ref={containerRef}
        className="w-[160px] h-[300px] overflow-hidden rounded-lg bg-white/5"
      />
    </div>
  );
};

export default AdsterraBanner160x300;
