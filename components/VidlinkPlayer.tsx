import React, { useEffect, useRef, useCallback } from 'react';
import { motion as m } from 'framer-motion';
import { useAuth } from './AuthContext';
import { CustomPlayer } from './CustomPlayer';
const motion = m as any;

interface VidlinkPlayerProps {
  movie: any;
  initialSeason?: number;
  initialEpisode?: number;
  onClose: () => void;
}

const VidlinkPlayer: React.FC<VidlinkPlayerProps> = ({ 
  movie, 
  initialSeason = 1, 
  initialEpisode = 1, 
  onClose 
}) => {
  const { updateProgress } = useAuth();
  
  const containerRef = useRef<HTMLDivElement>(null);
  const lastProgressRef = useRef<number>(0);

  const tmdbId = movie.tmdb_id || movie.id;
  const isTV = movie.type === 'TV Show' || movie.type === 'Series' || movie.type === 'Anime' || !!movie.first_air_date;
  
  const [season, setSeason] = React.useState(initialSeason);
  const [episode, setEpisode] = React.useState(initialEpisode);

  const rawTitle = movie?.title || movie?.name || '';
  const title = rawTitle && rawTitle !== 'Loading...' ? rawTitle : (isTV ? 'TV Show' : 'Movie');

  const handleEpisodeChange = useCallback((newSeason: number, newEpisode: number) => {
    setSeason(newSeason);
    setEpisode(newEpisode);
  }, []);

  // Attach a single progress listener as soon as the nested video element exists.
  // The previous implementation added a new listener every interval tick.
  useEffect(() => {
    let attachedVideo: HTMLVideoElement | null = null;
    let pollId: number | undefined;

    const handleTimeUpdate = () => {
      const video = attachedVideo;
      if (!video) return;
      const current = video.currentTime;
      const total = video.duration;
      if (Number.isFinite(total) && total > 0 && Number.isFinite(current)) {
        const progress = (current / total) * 100;
        if (Math.abs(progress - lastProgressRef.current) > 1) {
          lastProgressRef.current = progress;
          updateProgress(movie, season, episode, progress);
        }
      }
    };

    const tryAttach = () => {
      if (attachedVideo) return true;
      const video = containerRef.current?.querySelector('video');
      if (!video) return false;
      attachedVideo = video;
      video.addEventListener('timeupdate', handleTimeUpdate);
      return true;
    };

    lastProgressRef.current = 0;
    if (!tryAttach()) {
      pollId = window.setInterval(() => {
        if (tryAttach() && pollId !== undefined) {
          window.clearInterval(pollId);
        }
      }, 250);
    }

    return () => {
      if (pollId !== undefined) window.clearInterval(pollId);
      attachedVideo?.removeEventListener('timeupdate', handleTimeUpdate);
    };
  }, [movie, season, episode, updateProgress]);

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
      ref={containerRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-[9000] overflow-hidden bg-black"
    >
      <div className="relative w-full h-full min-h-0 flex items-center justify-center">
        <div className="relative w-full h-full overflow-hidden">
          <CustomPlayer
            tmdbId={tmdbId}
            season={isTV ? season : undefined}
            episode={isTV ? episode : undefined}
            title={title}
            onBack={onClose}
            year={movie.year}
            rating={movie.rating}
            description={movie.description}
            logo={(movie as any).logo || (movie as any).logo_path}
            poster={movie.poster}
            onEpisodeChange={handleEpisodeChange}
          />
        </div>
      </div>
    </motion.div>
  );
};

export default VidlinkPlayer;
