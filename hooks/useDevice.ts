
import { useState, useEffect } from 'react';
import { getPerformanceMetrics, PerformanceTier } from '../lib/performance';

export type DeviceType = 'mobile' | 'tablet' | 'desktop' | 'tv';

export const useDevice = () => {
  const [device, setDevice] = useState<DeviceType>('desktop');
  const [isTouch, setIsTouch] = useState(false);
  const [performance, setPerformance] = useState<PerformanceTier>('medium');

  useEffect(() => {
    const metrics = getPerformanceMetrics();
    setPerformance(metrics.tier);

    const checkDevice = () => {
      const ua = navigator.userAgent.toLowerCase();
      const width = window.innerWidth;

      // TV Detection
      const isTV = 
        ua.includes('smart-tv') || 
        ua.includes('smarttv') || 
        ua.includes('googletv') || 
        ua.includes('appletv') || 
        ua.includes('hbbtv') || 
        ua.includes('pov_tv') || 
        ua.includes('netcast') ||
        ua.includes('webos') ||
        ua.includes('tizen') ||
        ua.includes('roku') ||
        ua.includes('firetv') ||
        ua.includes('viera');

      if (isTV) {
        setDevice('tv');
      } else if (width < 768) {
        setDevice('mobile');
      } else if (width < 1024) {
        setDevice('tablet');
      } else {
        setDevice('desktop');
      }

      setIsTouch('ontouchstart' in window || navigator.maxTouchPoints > 0);
    };

    checkDevice();
    window.addEventListener('resize', checkDevice);
    return () => window.removeEventListener('resize', checkDevice);
  }, []);

  return {
    device,
    performance,
    isLowEnd: performance === 'low',
    isHighEnd: performance === 'high',
    isMobile: device === 'mobile',
    isTablet: device === 'tablet',
    isDesktop: device === 'desktop',
    isTV: device === 'tv',
    isTouch
  };
};
