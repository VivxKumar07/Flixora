import React, { useEffect, useRef } from 'react';

const NATIVE_BANNER_SRC = 'https://bancadeltempoidea.org/21/25fcbf6602d6867324baf9c575cd6edc';
const NATIVE_CONTAINER_ID = 'container-25fcbf6602d6867324baf9c575cd6edc';

export const AdsterraNativeBanner: React.FC<{ className?: string }> = ({ className = '' }) => {
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const script = document.createElement('script');
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    script.src = NATIVE_BANNER_SRC;
    wrapper.appendChild(script);

    return () => {
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
      const container = document.getElementById(NATIVE_CONTAINER_ID);
      if (container) {
        container.innerHTML = '';
      }
    };
  }, []);

  return (
    <div ref={wrapperRef} className={`w-full px-4 md:px-12 my-6 ${className}`}>
      <div id={NATIVE_CONTAINER_ID} />
    </div>
  );
};

export default AdsterraNativeBanner;
