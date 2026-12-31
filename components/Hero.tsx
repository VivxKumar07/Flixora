import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Play, Info, Star, Calendar, Plus, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { motion as m, AnimatePresence } from 'framer-motion';
import { Movie } from '../types';
import { useBrand } from './BrandContext';
import { useAuth } from './AuthContext';
import { tmdb } from '../lib/tmdb';
import { useDevice } from '../hooks/useDevice';
import { useNetworkSpeed } from '../hooks/useNetworkSpeed';
import { AddToListMenu } from './AddToListMenu';

const motion = m as any;

const wrap = (min: number, max: number, v: number) => {
  const rangeSize = max - min;
  return ((((v - min) % rangeSize) + rangeSize) % rangeSize) + min;
};

const variants = {
  enter: { opacity: 0, scale: 1.05 },
  center: { zIndex: 1, opacity: 1, scale: 1 },
  exit: { zIndex: 0, opacity: 0, scale: 0.95 }
};

const swipeConfidenceThreshold = 10000;
const swipePower = (offset: number, velocity: number) => Math.abs(offset) * velocity;

// Keep logos for the session so a refresh or a carousel return shows the title
// artwork immediately instead of flashing plain text for a few hundred ms.
const LOGO_CACHE_KEY = 'flixora-hero-logos';
const logoCache: Record<string, string> = (() => {
  try {
    return JSON.parse(sessionStorage.getItem(LOGO_CACHE_KEY) || '{}');
  } catch {
    return {};
  }
})();

const rememberLogo = (key: string, path: string) => {
  if (logoCache[key] === path) return;
  logoCache[key] = path;
  try {
    sessionStorage.setItem(LOGO_CACHE_KEY, JSON.stringify(logoCache));
  } catch {
    // Storage can be unavailable in private mode; the in-memory cache still works.
  }
};

interface HeroProps {
  movies: Movie[];
  onPlay: (movie: Movie) => void;
  onSelect: (movie: Movie) => void;
}

const Hero: React.FC<HeroProps> = ({ movies, onPlay, onSelect }) => {
  const [page, setPage] = useState([0, 0]);
  const [direction, setDirection] = useState(0);
  const [logoPath, setLogoPath] = useState<string | null>(null);
  const [loadingLogo, setLoadingLogo] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [details, setDetails] = useState<any>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadedBackdrop, setLoadedBackdrop] = useState(false);
  const [titleHeight, setTitleHeight] = useState(0);
  const titleBoxRef = useRef<HTMLDivElement>(null);
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;

  const { config, useImageLogos } = useBrand();
  const { isMobile, isTV, isLowEnd } = useDevice();
  const networkSpeed = useNetworkSpeed();

  const { watchlist } = useAuth();

  const [isAddToListOpen, setIsAddToListOpen] = useState(false);
  const addToListRef = useRef<HTMLDivElement>(null);

  const heroMovies = movies.slice(0, 6);
  const totalItems = heroMovies.length;
  const itemIndex = totalItems > 0 ? wrap(0, totalItems, page[0]) : 0;

  const movie = heroMovies.length > 0 ? heroMovies[itemIndex] : null;

  const measureTitleHeight = useCallback(() => {
    const el = titleBoxRef.current;
    if (!el) return;
    setTitleHeight(el.getBoundingClientRect().height);
  }, []);

  useEffect(() => {
    setTitleHeight(0);
    const el = titleBoxRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureTitleHeight());
    ro.observe(el);
    measureTitleHeight();
    return () => ro.disconnect();
  }, [movie?.id, logoPath, useImageLogos, measureTitleHeight]);

  // Reduce description lines ONLY for cards whose rendered title/logo is tall
  // enough to risk pushing the card up behind the navbar.
  const isVeryTallTitle =
    titleHeight >= 132 || (!logoPath && !loadingLogo && (movie?.title?.length ?? 0) > 26);
  const isTallTitle =
    !isVeryTallTitle &&
    (titleHeight >= 96 || (!logoPath && !loadingLogo && (movie?.title?.length ?? 0) > 16));
  const descriptionClampClass = isVeryTallTitle
    ? 'line-clamp-2'
    : isTallTitle
    ? 'line-clamp-2 lg:line-clamp-3'
    : 'line-clamp-2 sm:line-clamp-3 lg:line-clamp-4';

  const paginate = useCallback((newDirection: number) => {
    setPage([page[0] + newDirection, newDirection]);
  }, [page]);

  useEffect(() => {
    if (isPaused) return;
    const slideInterval = setInterval(() => paginate(1), 30000);
    return () => clearInterval(slideInterval);
  }, [paginate, isPaused]);

  useEffect(() => {
    let isMounted = true;
    const fetchLogoAndDetails = async () => {
      if (!movie?.tmdb_id) {
        setLogoPath(null);
        setDetails(null);
        setLoadingLogo(false);
        return;
      }
      const type = movie.type === 'TV Show' || movie.type === 'Anime' ? 'tv' : 'movie';
      const cacheKey = `${type}-${movie.tmdb_id}`;
      const cachedLogo = logoCache[cacheKey] || null;
      setLogoPath(cachedLogo);
      setLoadingLogo(!cachedLogo);

      try {
        const [imagesData, detailsData] = await Promise.all([
          tmdb.fetch(`/${type}/${movie.tmdb_id}/images`, { include_image_language: 'en,null,hi,ta,te,ml,kn,ko,ja,zh,es,fr,de,it,pt,ru' }),
          tmdb.fetch(`/${type}/${movie.tmdb_id}`, {})
        ]);
        if (isMounted) {
          let nextLogo: string | null = null;
          if (imagesData?.logos && imagesData.logos.length > 0) {
            const logo = imagesData.logos.find((l: any) => l.iso_639_1 === 'en') || imagesData.logos[0];
            nextLogo = logo.file_path;
            rememberLogo(cacheKey, nextLogo);
          }
          setLogoPath(nextLogo || cachedLogo);
          setDetails(detailsData);
          setLoadingLogo(false);
        }
      } catch (e) {
        console.error("Hero fetch error", e);
        if (isMounted) setLoadingLogo(false);
      }
    };
    fetchLogoAndDetails();
    return () => { isMounted = false; };
  }, [movie?.id, movie?.tmdb_id, movie?.type]);

  const backdropSize = isLowEnd || isMobile || networkSpeed === 'slow' ? 'w780' : 'w1280';
  const backdropUrl = (movie?.backdrop || '').startsWith('/')
    ? tmdb.getImage(movie.backdrop, backdropSize)
    : (movie?.backdrop || '');

  const isInWatchlist = (movieId: number) => watchlist.some(m => m.id === movieId);

  if (totalItems === 0) {
    return (
      <div className="relative w-full h-[76vh] sm:h-[78vh] md:h-[80vh] min-h-[540px] md:min-h-[600px] max-h-[860px] bg-transparent overflow-hidden">
        <div className="relative w-full h-full overflow-hidden bg-white/5 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="relative w-full h-[76vh] sm:h-[78vh] md:h-[80vh] min-h-[540px] md:min-h-[600px] max-h-[860px] bg-transparent overflow-hidden gpu-render">
      <div
        className="relative w-full h-full overflow-hidden transition-all duration-1000 bg-transparent group cursor-grab active:cursor-grabbing select-none"
        style={{ touchAction: 'pan-y' }}
      >
        <AnimatePresence initial={false} custom={direction}>
          <motion.div
            key={page[0]}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            drag={!isTV && !isMobile && !isLowEnd ? "x" : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={1}
            onDragStart={() => setIsPaused(true)}
            onDragEnd={(e: any, { offset, velocity }: any) => {
              setIsPaused(false);
              const swipe = swipePower(offset.x, velocity.x);
              if (swipe < -swipeConfidenceThreshold) paginate(1);
              else if (swipe > swipeConfidenceThreshold) paginate(-1);
            }}
            className="absolute inset-0 z-0 bg-transparent will-change-transform"
          >
            {!loaded && <div className="absolute inset-0 z-0 bg-white/[0.02]" />}
            <motion.img
              src={backdropUrl}
              className={`relative w-full h-full object-cover object-top pointer-events-none z-10 brightness-[1.18] saturate-[1.12] ${loaded ? 'opacity-100' : 'opacity-0'}`}
              style={{
                WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 68%, transparent 100%)',
                maskImage: 'linear-gradient(to bottom, black 0%, black 68%, transparent 100%)',
              }}
              alt={movie?.title}
              draggable={false}
              loading="eager"
              decoding="async"
              onLoad={() => setLoaded(true)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
            <div className="absolute inset-0 z-[11] pointer-events-none" style={{ background: 'linear-gradient(to top, rgba(9, 9, 11, 0.45) 0%, rgba(9, 9, 11, 0.25) 35%, transparent 72%)' }} />
            <div className="absolute inset-0 z-[11] pointer-events-none" style={{ background: 'linear-gradient(to right, rgba(9, 9, 11, 0.7) 0%, rgba(9, 9, 11, 0.25) 45%, transparent 80%)' }} />
          </motion.div>
        </AnimatePresence>

        <div className="absolute inset-0 flex items-end pt-[132px] md:pt-[142px] lg:pt-[140px] pb-10 px-5 md:px-10 lg:pb-12 lg:px-14 z-20 pointer-events-none max-w-[1800px] mx-auto">
          <div className="w-full flex flex-col lg:flex-row lg:items-end justify-between gap-6 lg:gap-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={`content-${movie?.id}`}
                initial={{ opacity: 0, y: 32, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.95 }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-auto hero-glass-surface rounded-[24px] sm:rounded-[28px] p-5 sm:p-7 lg:p-8 w-full max-w-xl flex flex-col items-start gap-2.5 sm:gap-3.5 lg:gap-4"
              >
                <div className="flex items-center gap-3 liquid-glass-pill px-4 py-2 rounded-full">
                  <span
                    className="w-3 h-3 rounded-full animate-pulse"
                    style={{ backgroundColor: 'var(--fluid-theme, #8B5CF6)' }}
                  />
                  <span className="text-[12px] font-bold uppercase tracking-[0.22em] text-white/90">
                    Featured {movie?.type === 'TV Show' ? 'Series' : 'Movie'}
                  </span>
                </div>

                <div
                  ref={titleBoxRef}
                  className="relative group cursor-pointer"
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelect(movie!)}
                >
                  {useImageLogos ? (
                    logoPath ? (
                      <img
                        onLoad={measureTitleHeight}
                        className="max-h-16 sm:max-h-28 lg:max-h-36 object-contain origin-left drop-shadow-2xl"
                        src={tmdb.getImage(logoPath, 'original')}
                        alt={movie?.title}
                      />
                    ) : loadingLogo ? (
                      <div className="h-16 w-64 max-w-full animate-pulse rounded-2xl bg-white/10 lg:h-24 lg:w-96" />
                    ) : (
                      <h1 className="text-3xl sm:text-6xl lg:text-7xl font-black text-white tracking-tight leading-[1.02] drop-shadow-2xl">
                        {movie?.title}
                      </h1>
                    )
                  ) : (
                    <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black text-white tracking-tight leading-[1.02] drop-shadow-2xl">
                      {movie?.title}
                    </h1>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm font-mono tabular-nums text-white/90">
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 border border-white/15">
                    <Star className="w-5 h-5" style={{ color: 'var(--fluid-theme, #8B5CF6)', fill: 'var(--fluid-theme, #8B5CF6)' }} />
                    {movie?.rating}
                  </span>
                  <span className="px-4 py-2 rounded-full bg-white/10 border border-white/15">
                    {movie?.year}
                  </span>
                  {details?.genres?.slice(0, 2).map((g: any) => (
                    <span key={g.id} className="font-sans px-4 py-2 rounded-full bg-white/[0.08] border border-white/12 text-white/85">
                      {g.name}
                    </span>
                  ))}
                </div>

                <p className={`text-xs sm:text-base text-white/80 leading-relaxed ${descriptionClampClass}`}>
                  {movie?.description}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    onClick={() => onPlay(movie!)}
                    className="h-12 px-7 rounded-full theme-btn-primary hover:scale-[1.04] font-bold text-sm sm:text-base tracking-wide flex items-center gap-2.5 transition-all active:scale-95 shadow-xl"
                  >
                    <Play size={18} className="fill-current" />
                    Play Now
                  </button>

                  <div className="relative" ref={addToListRef}>
                    <button
                      onClick={() => setIsAddToListOpen(!isAddToListOpen)}
                      className="h-12 px-5 rounded-full liquid-glass-pill text-white text-sm font-semibold flex items-center gap-2.5 hover:scale-[1.03] transition-all"
                      aria-label="Add to list"
                    >
                      {isInWatchlist(movie?.id || 0) ? (
                        <>
                          <Check size={18} style={{ color: 'var(--fluid-theme, #8B5CF6)' }} />
                          <span>Saved</span>
                        </>
                      ) : (
                        <>
                          <Plus size={18} />
                          <span>Watchlist</span>
                        </>
                      )}
                    </button>
                    <AddToListMenu
                      movie={movie}
                      isOpen={isAddToListOpen}
                      onClose={() => setIsAddToListOpen(false)}
                      placement="top"
                    />
                  </div>

                  <button
                    onClick={() => onSelect(movie!)}
                    className="h-12 w-12 rounded-full liquid-glass-pill text-white/90 hover:text-white flex items-center justify-center hover:scale-105 transition-all"
                    aria-label="More Info"
                    title="Details"
                  >
                    <Info size={20} />
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="hidden lg:flex items-center gap-3 pointer-events-auto liquid-glass-pill rounded-full h-12 px-5 animate-gentle-float">
              <button
                onClick={() => paginate(-1)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover-text-white hover:bg-white/15 transition-colors"
                aria-label="Previous slide"
              >
                <ChevronLeft size={18} />
              </button>
              <span className="text-xs font-mono tabular-nums text-white/85 tracking-wider">
                {String(itemIndex + 1).padStart(2, '0')} / {String(totalItems).padStart(2, '0')}
              </span>
              <div className="flex items-center gap-2">
                {heroMovies.map((_, idx) => {
                  const isActive = itemIndex === idx;
                  return (
                    <button
                      key={idx}
                      onClick={() => {
                        const diff = idx - itemIndex;
                        if (diff !== 0) {
                          setDirection(diff > 0 ? 1 : -1);
                          setPage([page[0] + diff, diff > 0 ? 1 : -1]);
                        }
                      }}
                      className={`relative transition-all duration-300 rounded-full overflow-hidden ${isActive ? 'w-8 h-1.5 bg-white/25' : 'w-1.5 h-1.5 bg-white/35 hover:bg-white/70'}`}
                      aria-label={`Slide ${idx + 1}`}
                    >
                      {isActive && !isPaused && (
                        <motion.div
                          key={itemIndex}
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: 20, ease: 'linear' }}
                          className="absolute inset-0 origin-left bg-white"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              <button
                onClick={() => paginate(1)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/15 transition-colors"
                aria-label="Next slide"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Hero;