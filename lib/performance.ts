
export type PerformanceTier = 'low' | 'medium' | 'high';

interface PerformanceMetrics {
  cores: number;
  memory?: number;
  tier: PerformanceTier;
  reducedMotion: boolean;
}

export const getPerformanceMetrics = (): PerformanceMetrics => {
  if (typeof window === 'undefined') return { cores: 4, tier: 'medium', reducedMotion: false };

  // 1. Check CPU cores
  const cores = navigator.hardwareConcurrency || 4;

  // 2. Check RAM (if available, mostly Chrome)
  const memory = (navigator as any).deviceMemory;

  // 3. Check User Preference (Accessibility)
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 4. Calculate Tier
  let tier: PerformanceTier = 'medium';

  // Low Tier: Budget phones, old TVs, or devices with < 4GB RAM or < 4 cores
  if (cores < 4 || (memory && memory < 4) || reducedMotion) {
    tier = 'low';
  } 
  // High Tier: Modern laptops, high-end phones, Desktop GPUs
  else if (cores >= 8 && (!memory || memory >= 8)) {
    tier = 'high';
  }

  return { cores, memory, tier, reducedMotion };
};
