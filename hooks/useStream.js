import { useState, useEffect, useRef } from 'react';

export const STREAM_API_BASE = (
  import.meta.env?.VITE_STREAM_API_URL || '/api/stream'
).replace(/\/+$/, '');

export function withFebboxToken(url) {
  let token = '';
  try {
    token = localStorage.getItem('flixora-febbox-token') || '';
  } catch {
    // Storage can be unavailable in restricted contexts; the public SDK still works.
  }
  if (!token || /[?&]febboxToken=/.test(url)) return url;
  return `${url}${url.includes('?') ? '&' : '?'}febboxToken=${encodeURIComponent(token)}`;
}

export function getDownloadsUrl(tmdbId, season, episode) {
  return season && episode
    ? `${STREAM_API_BASE}/downloads/tv/${tmdbId}/${season}/${episode}`
    : `${STREAM_API_BASE}/downloads/movie/${tmdbId}`;
}

export function getSubtitlesUrl(tmdbId, season, episode) {
  return season && episode
    ? `${STREAM_API_BASE}/subtitles/tv/${tmdbId}/${season}/${episode}`
    : `${STREAM_API_BASE}/subtitles/movie/${tmdbId}`;
}

function normalizeSource(event) {
  if (event?.source && typeof event.source === 'object' && event.source.url) {
    return event.source;
  }
  if (!event?.url) return null;
  return {
    source: typeof event.source === 'string' ? event.source : (event.server || 'vyla'),
    label: event.label || event.source || 'Server',
    url: event.url,
    server: event.server || '',
    quality: event.quality || 'Auto',
    type: event.type && event.type !== 'source' ? event.type : undefined,
    headers: event.headers || undefined,
  };
}

export function useStream(tmdbId, season, episode) {
  const [state, setState] = useState({
    sources: [],
    subtitles: [],
    meta: null,
    loading: false,
    done: false,
    error: null,
  });
  const abortRef = useRef(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!tmdbId) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const url = withFebboxToken(
      season && episode
        ? `${STREAM_API_BASE}/tv?id=${tmdbId}&season=${season}&episode=${episode}`
        : `${STREAM_API_BASE}/movie?id=${tmdbId}`
    );

    setState({ sources: [], subtitles: [], meta: null, loading: true, done: false, error: null });

    let gotSubtitles = false;

    (async () => {
      try {
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { Accept: 'text/event-stream' },
        });
        if (!res.ok || !res.body) {
          throw new Error(`Stream API responded with ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith('data:')) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;

            let event;
            try {
              event = JSON.parse(jsonStr);
            } catch {
              continue;
            }

            if (event.type === 'meta') {
              const subs = Array.isArray(event.subtitles) ? event.subtitles : [];
              if (subs.length > 0) gotSubtitles = true;
              setState((s) => ({
                ...s,
                meta: event.meta ?? null,
                subtitles: subs.length > 0 ? subs : s.subtitles,
              }));
            } else if (event.type === 'done') {
              // Discovery is complete, but wait for the subtitle fallback below
              // before marking the whole stream state as done.
              setState((s) => ({ ...s, loading: false }));
            } else {
              const normalized = normalizeSource(event);
              if (normalized) {
                setState((s) => {
                  if (s.sources.some((existing) => existing.url === normalized.url)) return s;
                  return { ...s, sources: [...s.sources, normalized] };
                });
              }
            }
          }
        }

        // Supplement with Vyla REST subtitles if SSE meta did not include any
        if (!gotSubtitles && !controller.signal.aborted) {
          try {
            const subRes = await fetch(withFebboxToken(getSubtitlesUrl(tmdbId, season, episode)), {
              signal: controller.signal,
            });
            if (subRes.ok) {
              const subData = await subRes.json();
              if (Array.isArray(subData) && subData.length > 0) {
                setState((s) => ({ ...s, subtitles: subData }));
              }
            }
          } catch {
            // Non-fatal if subtitles endpoint is unavailable
          }
        }

        if (!controller.signal.aborted) {
          setState((s) => ({ ...s, loading: false, done: true }));
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          setState((s) => ({ ...s, loading: false, done: true, error: err.message }));
        }
      }
    })();

    return () => controller.abort();
  }, [tmdbId, season, episode, retryCount]);

  return { ...state, retry: () => setRetryCount((n) => n + 1) };
}
