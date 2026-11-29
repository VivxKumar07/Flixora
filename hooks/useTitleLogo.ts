import { useEffect, useState } from 'react';
import { tmdb } from '../lib/tmdb';

const inFlightLogos = new Map<string, Promise<string | null>>();

export function useTitleLogo(
  id: number | undefined,
  mediaType: string | undefined,
  enabled: boolean
): string | null {
  const type: 'movie' | 'tv' =
    mediaType === 'TV Show' || mediaType === 'Series' || mediaType === 'Anime' || mediaType === 'tv'
      ? 'tv'
      : 'movie';
  const cacheKey = id ? `${type}-${id}` : '';

  const [logoPath, setLogoPath] = useState<string | null>(() => {
    if (!enabled || !cacheKey) return null;
    try {
      const raw = sessionStorage.getItem('flixora-hero-logos');
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed[cacheKey] === 'string' ? parsed[cacheKey] : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!enabled || !id) {
      setLogoPath(null);
      return;
    }
    let cancelled = false;
    let pending = inFlightLogos.get(cacheKey);
    if (!pending) {
      pending = tmdb.getTitleLogo(id, type).finally(() => {
        inFlightLogos.delete(cacheKey);
      });
      inFlightLogos.set(cacheKey, pending);
    }
    pending.then((path) => {
      if (!cancelled) setLogoPath(path);
    });
    return () => {
      cancelled = true;
    };
  }, [id, type, cacheKey, enabled]);

  return logoPath;
}
