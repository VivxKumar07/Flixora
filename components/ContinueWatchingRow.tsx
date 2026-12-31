import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion as m } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, ImageOff, MoreHorizontal, Pencil, Play, X } from 'lucide-react';
import { useAuth } from './AuthContext';
import { useBrand } from './BrandContext';
import { tmdb } from '../lib/tmdb';
import { useTitleLogoState } from '../hooks/useTitleLogo';

const motion = m as any;

const ContinueWatchingTitle: React.FC<{ item: any; enabled: boolean }> = ({ item, enabled }) => {
  const { logoPath, loading } = useTitleLogoState(item.tmdb_id || item.id, item.type, enabled);
  if (logoPath) {
    return (
      <img
        src={tmdb.getImage(logoPath, 'w300')}
        alt={item.title}
        loading="eager"
        decoding="async"
        draggable={false}
        className="max-h-9 md:max-h-10 max-w-[85%] object-contain object-left drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] spoiler-sensitive"
      />
    );
  }
  if (loading && enabled) {
    return <div className="h-7 md:h-8 w-32 max-w-[75%] rounded-md bg-white/10 animate-pulse" aria-hidden="true" />;
  }
  return (
    <h3 className="text-sm md:text-base font-bold text-white line-clamp-1 spoiler-sensitive">
      {item.title}
    </h3>
  );
};

interface ContinueWatchingRowProps {
  onPlay: (movie: any, s: number, e: number) => void;
  onSelect: (movie: any) => void;
}

const ContinueWatchingRow: React.FC<ContinueWatchingRowProps> = ({ onPlay, onSelect }) => {
  const { continueWatching, user, removeFromContinueWatching } = useAuth();
  const { cornerStyle, reducedMotion, glassSheen, useImageLogos } = useBrand();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const items = useMemo(
    () => (continueWatching || []).filter((item) => item && item.id != null).slice(0, 24),
    [continueWatching],
  );

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScrollState();
    el.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState, { passive: true });
    return () => {
      el.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
    };
  }, [items.length, updateScrollState]);

  if (!user || items.length === 0) return null;

  const scroll = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const amount = Math.max(300, el.clientWidth * 0.78);
    el.scrollBy({ left: direction === 'left' ? -amount : amount, behavior: 'smooth' });
  };

  const radiusClass =
    cornerStyle === 'Sharp'
      ? 'rounded-md'
      : cornerStyle === 'Pill'
        ? 'rounded-3xl'
        : 'rounded-2xl';

  const innerRadiusClass =
    cornerStyle === 'Sharp'
      ? 'rounded-[4px]'
      : cornerStyle === 'Pill'
        ? 'rounded-[20px]'
        : 'rounded-[12px]';

  return (
    <section
      className="home-row px-4 md:px-6 py-6 relative group/row overflow-visible"
      aria-labelledby="continue-watching-title"
    >
      <div className="flex items-center justify-between mb-6 px-4 md:px-16 relative z-50">
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/35">
            Pick up where you left off
          </span>
          <div className="flex items-center gap-2.5">
            <h2
              id="continue-watching-title"
              className="text-2xl md:text-3xl font-bold text-white tracking-tight opacity-95"
            >
              Continue Watching
            </h2>
            <span
              className="inline-flex items-center justify-center min-w-[26px] h-[26px] px-2 rounded-full text-xs font-bold text-white/90 border border-white/15"
              style={{
                background: 'color-mix(in srgb, var(--fluid-theme, #8B5CF6) 24%, rgba(255, 255, 255, 0.06))',
              }}
            >
              {items.length}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsEditing((value) => !value)}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold tracking-wide transition-all cursor-pointer ${
            isEditing
              ? 'theme-btn-primary shadow-lg'
              : 'liquid-glass-pill text-white/75 hover:text-white'
          }`}
          aria-pressed={isEditing}
        >
          {isEditing ? <Check size={14} /> : <Pencil size={14} />}
          <span>{isEditing ? 'Done' : 'Manage'}</span>
        </button>
      </div>

      <div className="relative group/row">
        {canLeft && (
          <div
            onClick={() => scroll('left')}
            className="absolute left-0 top-1/2 -translate-y-1/2 h-[205px] md:h-[250px] w-[52px] md:w-[72px] z-[100] flex items-center justify-center cursor-pointer opacity-100 md:opacity-0 group-hover/row:opacity-100 transition-opacity duration-300 pointer-events-auto bg-gradient-to-r from-black/80 via-black/45 to-transparent rounded-r-2xl"
            aria-label="Scroll continue watching left"
            role="button"
            tabIndex={0}
          >
            <ChevronLeft size={48} className="text-white drop-shadow-lg transition-transform duration-200 hover:scale-110" />
          </div>
        )}
        {canRight && (
          <div
            onClick={() => scroll('right')}
            className="absolute right-0 top-1/2 -translate-y-1/2 h-[205px] md:h-[250px] w-[52px] md:w-[72px] z-[100] flex items-center justify-center cursor-pointer opacity-100 md:opacity-0 group-hover/row:opacity-100 transition-opacity duration-300 pointer-events-auto bg-gradient-to-l from-black/80 via-black/45 to-transparent rounded-l-2xl"
            aria-label="Scroll continue watching right"
            role="button"
            tabIndex={0}
          >
            <ChevronRight size={48} className="text-white drop-shadow-lg transition-transform duration-200 hover:scale-110" />
          </div>
        )}

        <div
          ref={scrollRef}
          className="flex gap-4 overflow-x-auto py-6 px-6 md:px-16 -my-6 overflow-y-hidden cursor-default w-full custom-scrollbar"
          style={{ scrollBehavior: 'smooth', WebkitOverflowScrolling: 'touch', touchAction: 'pan-x pan-y', gap: '16px' }}
        >
          <AnimatePresence initial={false}>
            {items.map((item, idx) => {
              const season = Number(item.lastPlayedSeason) || 1;
              const episode = Number(item.lastPlayedEpisode) || 1;
              const isTV = item.type === 'TV Show' || item.type === 'Anime';
              const progress = Math.min(100, Math.max(0, Number(item.progressPercent) || 0));
              const artwork = item.backdrop
                ? item.backdrop.startsWith('/')
                  ? tmdb.getImage(item.backdrop, 'w780')
                  : item.backdrop
                : item.poster && item.poster.startsWith('/')
                  ? tmdb.getImage(item.poster, 'w780')
                  : item.poster;

              const resume = () => {
                if (!isEditing) onPlay(item, season, episode);
              };

              return (
                <motion.div
                  key={item.id}
                  initial={reducedMotion ? false : { opacity: 0, y: 16, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reducedMotion ? undefined : { opacity: 0, scale: 0.94 }}
                  transition={{ duration: 0.35, delay: Math.min(idx * 0.04, 0.25), ease: [0.16, 1, 0.3, 1] }}
                  className={`movie-card relative w-[250px] min-w-[250px] md:w-[350px] md:min-w-[350px] flex-shrink-0 flex flex-col cursor-pointer group ${
                    !reducedMotion ? 'motion-card' : ''
                  }`}
                  onClick={resume}
                >
                  <div
                    className={`relative z-10 w-full h-[205px] md:h-[250px] ${radiusClass} p-3 liquid-glass-card ${
                      glassSheen ? 'liquid-sheen' : ''
                    } overflow-hidden transition-all duration-500 group-hover:border-white/35`}
                  >
                    <div className={`relative w-full h-full ${innerRadiusClass} overflow-hidden bg-[#0e0e11]`}>
                      {artwork ? (
                        <img
                          src={artwork}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                          className={`w-full h-full object-cover pointer-events-none transition-transform duration-500 ${
                            reducedMotion ? '' : 'group-hover:scale-105'
                          }`}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-zinc-900/60 text-white/20">
                          <ImageOff size={28} />
                        </div>
                      )}

                      <div className="absolute inset-0 z-10 bg-gradient-to-t from-black/95 via-black/35 to-transparent" />

                      <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5">
                        <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest text-white/95 liquid-glass-pill">
                          {isTV ? `S${season} · E${episode}` : item.type || 'Movie'}
                        </span>
                      </div>

                      {isEditing ? (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            removeFromContinueWatching(item.id);
                          }}
                          aria-label={`Remove ${item.title} from Continue Watching`}
                          className="absolute top-3 right-3 z-30 w-9 h-9 rounded-full flex items-center justify-center bg-red-600/85 hover:bg-red-500 text-white border border-red-300/40 shadow-lg transition-all hover:scale-110"
                        >
                          <X size={16} strokeWidth={2.5} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onSelect(item);
                          }}
                          aria-label={`More options for ${item.title}`}
                          className="absolute top-3 right-3 z-30 w-9 h-9 rounded-full flex items-center justify-center liquid-glass-pill text-white/85 hover:text-white opacity-80 md:opacity-0 group-hover:opacity-100 transition-all hover:scale-110"
                        >
                          <MoreHorizontal size={16} />
                        </button>
                      )}

                      {!isEditing && (
                        <div className="absolute inset-0 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-black/20 flex items-center justify-center">
                          <div className="w-14 h-14 rounded-full liquid-glass-pill flex items-center justify-center text-white shadow-2xl transform scale-90 group-hover:scale-100 transition-transform duration-300">
                            <Play size={22} fill="currentColor" className="ml-0.5" />
                          </div>
                        </div>
                      )}

                      <div className="absolute inset-x-0 bottom-0 z-20 px-4 pt-3 pb-3.5">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-white/60 mb-1">
                          <span>{isTV ? 'Continue Series' : 'Resume Movie'}</span>
                          <span className="font-mono tabular-nums text-white/85">
                            {progress > 0 ? `${Math.round(progress)}%` : 'Start'}
                          </span>
                        </div>
                        <ContinueWatchingTitle item={item} enabled={Boolean(useImageLogos)} />
                        <div
                          className="mt-2 h-1 w-full rounded-full bg-white/15 overflow-hidden"
                          aria-label={`${Math.round(progress)} percent watched`}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.max(4, progress)}%`,
                              background: 'linear-gradient(90deg, var(--fluid-theme, #8B5CF6), rgba(255, 255, 255, 0.95))',
                              boxShadow: '0 0 12px color-mix(in srgb, var(--fluid-theme, #8B5CF6) 75%, transparent)',
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
};

export default ContinueWatchingRow;
