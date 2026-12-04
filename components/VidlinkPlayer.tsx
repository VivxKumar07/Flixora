import React, { useEffect, useRef, useMemo, useState } from 'react';
import { motion as m } from 'framer-motion';
import { X } from 'lucide-react';
import { useAuth } from './AuthContext';
import { useBrand } from './BrandContext';
const motion = m as any;

interface VidlinkPlayerProps {
  movie: any;
  initialSeason?: number;
  initialEpisode?: number;
  onClose: () => void;
}

const CINELITE_ORIGIN = 'https://embed.cinelite.xyz';

const mapPreferredQuality = (quality: string): string => {
  switch (quality) {
    case '2160p':
      return '4k';
    case '1080p':
      return '1080p';
    case '720p':
      return '720p';
    case '480p':
      return '480p';
    case 'Auto':
    default:
      return 'auto';
  }
};

const VidlinkPlayer: React.FC<VidlinkPlayerProps> = ({
  movie,
  initialSeason = 1,
  initialEpisode = 1,
  onClose,
}) => {
  const { updateProgress } = useAuth();
  const { config, preferredQuality, febboxToken } = useBrand();

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const lastProgressRef = useRef<number>(0);

  const tmdbId = movie.tmdb_id || movie.id;
  const isTV =
    movie.type === 'TV Show' ||
    movie.type === 'Series' ||
    movie.type === 'Anime' ||
    !!movie.first_air_date;

  const [season, setSeason] = useState(initialSeason);
  const [episode, setEpisode] = useState(initialEpisode);

  const rawTitle = movie?.title || movie?.name || '';
  const title = rawTitle && rawTitle !== 'Loading...' ? rawTitle : isTV ? 'TV Show' : 'Movie';

  const mappedQuality = useMemo(() => mapPreferredQuality(preferredQuality), [preferredQuality]);
  const themeHex = useMemo(() => (config?.primary || '#8B5CF6').replace(/^#/, ''), [config?.primary]);

  const embedUrl = useMemo(() => {
    const basePath = isTV
      ? `${CINELITE_ORIGIN}/tv/${tmdbId}/${season}/${episode}`
      : `${CINELITE_ORIGIN}/movie/${tmdbId}`;

    const params = new URLSearchParams({
      color: themeHex,
      quality: mappedQuality,
      suggestionui: 'false',
    });

    return `${basePath}?${params.toString()}`;
  }, [isTV, tmdbId, season, episode, themeHex, mappedQuality]);

  useEffect(() => {
    lastProgressRef.current = 0;
  }, [tmdbId, season, episode]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== CINELITE_ORIGIN) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'CINELITE_EXIT_PLAYER') {
        onClose();
        return;
      }

      if (data.type === 'CINELITE_EPISODE_CHANGED') {
        const nextSeason = Number(data.season ?? data.payload?.season);
        const nextEpisode = Number(data.episode ?? data.payload?.episode);
        if (Number.isFinite(nextSeason) && nextSeason > 0) setSeason(nextSeason);
        if (Number.isFinite(nextEpisode) && nextEpisode > 0) setEpisode(nextEpisode);
        return;
      }

      if (data.type === 'CINELITE_PLAYBACK_PROGRESS') {
        const payload = data.payload || data;
        const progress = Number(payload?.progress);
        const msgSeason = Number(payload?.season);
        const msgEpisode = Number(payload?.episode);
        const activeSeason = Number.isFinite(msgSeason) && msgSeason > 0 ? msgSeason : season;
        const activeEpisode = Number.isFinite(msgEpisode) && msgEpisode > 0 ? msgEpisode : episode;

        if (Number.isFinite(progress) && Math.abs(progress - lastProgressRef.current) > 1) {
          lastProgressRef.current = progress;
          updateProgress(movie, activeSeason, activeEpisode, progress);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [movie, season, episode, updateProgress, onClose]);

  const handleIframeLoad = () => {
    const targetWindow = iframeRef.current?.contentWindow;
    if (!targetWindow) return;

    targetWindow.postMessage(
      { type: 'CINELITE_SYNC_SETTINGS', preferredQuality: mappedQuality },
      CINELITE_ORIGIN
    );

    if (febboxToken) {
      targetWindow.postMessage(
        { type: 'CINELITE_SYNC_FEBBOX_TOKEN', token: febboxToken },
        CINELITE_ORIGIN
      );
    }
  };

  useEffect(() => {
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) onClose();
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = 'auto';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-[9000] overflow-hidden bg-black"
    >
      <div className="relative w-full h-full min-h-0 flex items-center justify-center">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close player"
          className="absolute top-4 right-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white/90 backdrop-blur-md border border-white/15 transition hover:bg-black/80 hover:text-white focus:outline-none"
          style={{ boxShadow: `0 0 0 1px ${config?.primary || '#8B5CF6'}33` }}
        >
          <X className="h-5 w-5" />
        </button>

        <div className="relative w-full h-full overflow-hidden">
          <iframe
            ref={iframeRef}
            src={embedUrl}
            title={title}
            onLoad={handleIframeLoad}
            className="w-full h-full border-0"
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture; presentation"
            allowFullScreen
          />
        </div>
      </div>
    </motion.div>
  );
};

export default VidlinkPlayer;
