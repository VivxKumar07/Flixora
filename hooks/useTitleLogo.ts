import { useEffect, useState } from 'react';
import { tmdb } from '../lib/tmdb';

const LOGO_CACHE_KEY = 'flixora-hero-logos';
const inFlightLogos = new Map<string, Promise<string | null>>();

const memoryCache: Record<string, string> = (() => {
  try {
    const raw = sessionStorage.getItem(LOGO_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
})();

const persistLogo = (key: string, value: string) => {
  memoryCache[key] = value;
  try {
    sessionStorage.setItem(LOGO_CACHE_KEY, JSON.stringify(memoryCache));
  } catch {}
};

export interface TitleLogoState {
  logoPath: string | null;
  loading: boolean;
}

export function useTitleLogoState(
  id: number | undefined,
  mediaType: string | undefined,
  enabled: boolean
): TitleLogoState {
  const type: 'movie' | 'tv' =
    mediaType === 'TV Show' || mediaType === 'Series' || mediaType === 'Anime' || mediaType === 'tv'
      ? 'tv'
      : 'movie';
  const cacheKey = id ? `${type}-${id}` : '';

  const [state, setState] = useState<TitleLogoState>(() => {
    if (!enabled || !cacheKey) return { logoPath: null, loading: false };
    if (Object.prototype.hasOwnProperty.call(memoryCache, cacheKey)) {
      return { logoPath: memoryCache[cacheKey] || null, loading: false };
    }
    return { logoPath: null, loading: true };
  });

  useEffect(() => {
    if (!enabled || !id) {
      setState({ logoPath: null, loading: false });
      return;
    }

    if (Object.prototype.hasOwnProperty.call(memoryCache, cacheKey)) {
      setState({ logoPath: memoryCache[cacheKey] || null, loading: false });
      return;
    }

    let cancelled = false;
    setState((prev) => (prev.logoPath ? prev : { logoPath: null, loading: true }));

    let pending = inFlightLogos.get(cacheKey);
    if (!pending) {
      pending = tmdb
        .getTitleLogo(id, type)
        .then((path) => {
          persistLogo(cacheKey, path || '');
          return path;
        })
        .catch(() => {
          return null;
        })
        .finally(() => {
          inFlightLogos.delete(cacheKey);
        });
      inFlightLogos.set(cacheKey, pending);
    }

    pending.then((path) => {
      if (!cancelled) {
        setState({ logoPath: path || null, loading: false });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [id, type, cacheKey, enabled]);

  return state;
}

export function useTitleLogo(
  id: number | undefined,
  mediaType: string | undefined,
  enabled: boolean
): string | null {
  return useTitleLogoState(id, mediaType, enabled).logoPath;
}
