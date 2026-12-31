import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Movie } from '../types';
import { Star, Play, ChevronLeft, ChevronRight, ImageOff, Plus, ArrowRight, Check } from 'lucide-react';
import { useBrand } from './BrandContext';
import { useAuth } from './AuthContext';
import { tmdb } from '../lib/tmdb';
import { useTitleLogoState } from '../hooks/useTitleLogo';

type CardVariant = 'poster' | 'landscape' | 'ranked';

interface MovieRowProps {
  title: React.ReactNode;
  endpoint?: string;
  params?: Record<string, string>;
  initialMovies?: Movie[];
  onSelect: (m: Movie) => void;
  onRate?: (id: number, rating: number) => void;
  isLoading?: boolean;
  onSeeAll?: (params: Record<string, string>, label?: string, endpoint?: string) => void;
  hideSeeMore?: boolean;
  titleExtra?: React.ReactNode;
  id?: string;
  variant?: CardVariant;
  eyebrow?: string;
}

const getCardHeightClass = (variant: CardVariant | string, cardDensity: string) => {
  if (variant === 'landscape') return 'h-[205px] md:h-[250px]';
  if (variant === 'ranked') return 'h-[250px] md:h-[320px]';
  if (cardDensity === 'Compact') return 'h-[230px] md:h-[295px]';
  if (cardDensity === 'Cinematic') return 'h-[290px] md:h-[370px]';
  return 'h-[260px] md:h-[340px]';
};

const normalizeType = (item: any, endpoint?: string): Movie['type'] => {
  if (item.media_type === 'tv' || item.first_air_date || endpoint?.includes('/tv')) return 'TV Show';
  if (item.media_type === 'movie') return 'Movie';
  return 'Movie';
};

const MovieRow: React.FC<MovieRowProps> = ({ title, endpoint, params = {}, initialMovies = [], onSelect, onRate, isLoading: externalLoading, onSeeAll, hideSeeMore, titleExtra, id, variant = 'poster', eyebrow }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const { cardDensity } = useBrand();
  const isRankedRow = variant === 'ranked';
  const rowHeightClass = getCardHeightClass(variant, cardDensity);

  const [movies, setMovies] = useState<Movie[]>(isRankedRow ? initialMovies.slice(0, 10) : initialMovies);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [scrollLeftPos, setScrollLeftPos] = useState(0);
  const [isAtEnd, setIsAtEnd] = useState(false);
  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' && window.innerWidth < 768);
  const [hasEnteredView, setHasEnteredView] = useState(initialMovies.length > 0);
  const [isInitialFetched, setIsInitialFetched] = useState(false);

  // Native observer: one cheap callback per row instead of a motion observer
  // for every card in every row.
  useEffect(() => {
    if (hasEnteredView || !containerRef.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setHasEnteredView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '600px 0px' }
    );
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [hasEnteredView]);

  useEffect(() => {
    if (initialMovies && initialMovies.length > 0) {
      setMovies(isRankedRow ? initialMovies.slice(0, 10) : initialMovies);
      setIsInitialFetched(true);
    }
  }, [initialMovies, isRankedRow]);

  const isCurrentlyLoading = loading || externalLoading;

  const fetchMore = useCallback(async () => {
    if (!endpoint || loading || !hasMore || isRankedRow) return;
    setLoading(true);
    try {
      const data = await tmdb.fetch(endpoint, { ...params, page: (page + 1).toString() });
      if (data && data.results) {
        const newMovies: Movie[] = data.results.map((item: any) => ({
          id: item.id,
          tmdb_id: item.id,
          title: item.title || item.name || 'Untitled',
          poster: item.poster_path || '',
          backdrop: item.backdrop_path || '',
          rating: Number(item.vote_average?.toFixed(1)) || 0,
          votes: item.vote_count || 0,
          year: (item.release_date || item.first_air_date || '').split('-')[0] || 'N/A',
          release_date: item.release_date || item.first_air_date || '',
          genres: [],
          type: normalizeType(item, endpoint),
          description: item.overview || ''
        })).filter((m: Movie) => m.poster && m.backdrop);

        const now = new Date();
        now.setHours(0, 0, 0, 0);

        const filtered = newMovies.filter((m: Movie) => {
          if (!m.release_date) return true;
          const rDate = new Date(m.release_date);
          return rDate <= now;
        });

        setMovies(prev => {
          const combined = [...prev, ...filtered];
          return Array.from(new Map(combined.map(m => [m.id, m])).values()).slice(0, 28);
        });
        setPage(p => p + 1);
        const maxPages = 2;
        if (data.page >= data.total_pages || page >= maxPages) setHasMore(false);
      }
    } catch (err) { console.error("Failed to load more movies:", err); } 
    finally { setLoading(false); }
  }, [endpoint, page, loading, hasMore, params]);

  // Initial fetch only when in view
  useEffect(() => {
    if (endpoint && hasEnteredView && !isInitialFetched) {
      const initFetch = async () => {
        setLoading(true);
        try {
          const data = await tmdb.fetch(endpoint, { ...params, page: '1' });
          
          if (data && data.results) {
            const normalized = data.results.map((item: any) => ({
              id: item.id,
              tmdb_id: item.id,
              title: item.title || item.name || 'Untitled',
              poster: item.poster_path || '',
              backdrop: item.backdrop_path || '',
              rating: Number(item.vote_average?.toFixed(1)) || 0,
              votes: item.vote_count || 0,
              year: (item.release_date || item.first_air_date || '').split('-')[0] || 'N/A',
              release_date: item.release_date || item.first_air_date || '',
              genres: [],
              type: normalizeType(item, endpoint),
              description: item.overview || ''
            })).filter((m: Movie) => m.poster && m.backdrop);

            const now = new Date();
            now.setHours(0, 0, 0, 0);

            const filtered = normalized.filter((m: Movie) => {
              if (!m.release_date) return true;
              const rDate = new Date(m.release_date);
              return rDate <= now;
            });

            // Strictly 10 cards for Top 10 ranked rows; 14 cards for standard rails.
            const maxItems = isRankedRow ? 10 : 14;
            setMovies(filtered.slice(0, maxItems));
            setPage(1);
            setHasMore(!isRankedRow && data.page < data.total_pages);
            setScrollLeftPos(0);
            setIsAtEnd(false);
            setIsInitialFetched(true);
            
            if (scrollRef.current) scrollRef.current.scrollTo({ left: 0 });
          } else {
            setMovies([]);
          }
        } catch (err) {
          console.error("Failed initial fetch:", err);
        } finally {
          setLoading(false);
        }
      };
      initFetch();
    }
  }, [endpoint, hasEnteredView, isInitialFetched, JSON.stringify(params)]);

  // Reset if endpoint/params change significantly
  useEffect(() => {
    if (isInitialFetched) {
        setIsInitialFetched(false);
        setMovies([]);
    }
  }, [endpoint, JSON.stringify(params)]);

  const checkScroll = useCallback(() => {
    if (scrollRef.current) {
      const { scrollLeft, clientWidth, scrollWidth } = scrollRef.current;
      setScrollLeftPos(scrollLeft);
      setIsAtEnd(scrollWidth <= clientWidth + 5 || Math.ceil(scrollLeft + clientWidth) >= scrollWidth - 5);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(checkScroll, 100);
    let resizeTimer: number;
    const handleResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(checkScroll, 150);
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize);
    return () => {
      clearTimeout(timer);
      clearTimeout(resizeTimer);
      window.removeEventListener('resize', handleResize);
    };
  }, [movies, checkScroll]);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const { scrollLeft, clientWidth } = scrollRef.current;
      const scrollTo = direction === 'left' ? scrollLeft - clientWidth / 1.2 : scrollLeft + clientWidth / 1.2;
      scrollRef.current.scrollTo({ left: scrollTo, behavior: 'smooth' });
    }
  };

  return (
    <section
      id={id}
      ref={containerRef}
      className="home-row px-4 md:px-6 py-6 relative group/row overflow-visible min-h-[340px]"
    >
      {title && (
        <div className="flex items-center justify-between mb-6 px-4 md:px-16 relative z-50">
          <div className="flex flex-col gap-1">
            {eyebrow && (
              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/35">
                {eyebrow}
              </span>
            )}
            <div className="text-2xl md:text-3xl font-bold text-white flex items-center gap-1.5 tracking-tight opacity-95">
              {title}
              {titleExtra}
            </div>
          </div>
          {!hideSeeMore && (
            <button 
              onClick={(e) => {
                e.stopPropagation();
                onSeeAll?.(params, title, endpoint);
              }} 
              className="group/btn flex items-center gap-1.5 text-[10px] md:text-sm font-bold text-white/40 uppercase tracking-wider hover:text-white transition-all cursor-pointer relative z-50"
            >
              <span>View All</span>
              <ArrowRight size={16} className="transition-transform duration-300 group-hover/btn:translate-x-1" />
            </button>
          )}
        </div>
      )}
      <div className="relative group/row">
        {/* Left Navigation Area — vertically centered to match exact card height */}
        {scrollLeftPos > 0 && (
          <div 
            onClick={() => scroll('left')}
            className={`absolute left-0 top-1/2 -translate-y-1/2 ${rowHeightClass} w-[52px] md:w-[72px] z-[100] flex items-center justify-center cursor-pointer opacity-100 md:opacity-0 group-hover/row:opacity-100 transition-opacity duration-300 pointer-events-auto bg-gradient-to-r from-black/80 via-black/45 to-transparent rounded-r-2xl`}
          >
            <ChevronLeft size={48} className="text-white drop-shadow-lg transition-transform duration-200 hover:scale-110" />
          </div>
        )}

        {/* Right Navigation Area — vertically centered to match exact card height */}
        {!isAtEnd && (
          <div 
            onClick={() => scroll('right')}
            className={`absolute right-0 top-1/2 -translate-y-1/2 ${rowHeightClass} w-[52px] md:w-[72px] z-[100] flex items-center justify-center cursor-pointer opacity-100 md:opacity-0 group-hover/row:opacity-100 transition-opacity duration-300 pointer-events-auto bg-gradient-to-l from-black/80 via-black/45 to-transparent rounded-l-2xl`}
          >
            <ChevronRight size={48} className="text-white drop-shadow-lg transition-transform duration-200 hover:scale-110" />
          </div>
        )}

        <div 
          ref={scrollRef}
          onScroll={() => { 
            if (scrollRef.current) {
               const { scrollLeft, clientWidth, scrollWidth } = scrollRef.current;
               if (Math.abs(scrollLeft - scrollLeftPos) > 100 || scrollLeft === 0 || scrollLeft + clientWidth >= scrollWidth - 10) {
                  setScrollLeftPos(scrollLeft);
                  setIsAtEnd(Math.ceil(scrollLeft + clientWidth) >= scrollWidth - 2);
                }
                if (!isRankedRow && scrollLeft + clientWidth >= scrollWidth - 100) fetchMore();
             }
           }}
           className="flex gap-4 overflow-x-auto py-6 px-6 md:px-16 -my-6 overflow-y-hidden cursor-default w-full custom-scrollbar"
           style={{ scrollBehavior: 'smooth', WebkitOverflowScrolling: 'touch', touchAction: 'pan-x pan-y', gap: '16px' }}
         >
           {!hasEnteredView || (movies.length === 0 && loading) ? (
             Array.from({ length: isMobile ? 3 : 6 }).map((_, i) => (
               <div key={`init-skeleton-${i}`} className={`min-w-[150px] md:min-w-[220px] ${rowHeightClass} rounded-2xl bg-white/[0.02] shrink-0 border border-white/5 animate-pulse`} />
             ))
           ) : movies.length > 0 ? (
             movies.map((movie, idx) => (
               <div key={movie.id} className="snap-start shrink-0 pointer-events-auto">
                 <MovieCard movie={movie} onSelect={onSelect} isMobile={isMobile} variant={variant} index={idx} />
               </div>
             ))
           ) : !loading && movies.length === 0 && isInitialFetched ? (
              <div className="flex items-center justify-center w-full py-14 text-white/20 uppercase font-black tracking-tighter text-sm">
                 No items found
              </div>
           ) : null}
           {loading && movies.length > 0 && Array.from({ length: 3 }).map((_, i) => (
             <div key={`skeleton-${i}`} className={`min-w-[150px] md:min-w-[220px] ${rowHeightClass} rounded-2xl bg-white/[0.02] shrink-0 border border-white/5`} />
           ))}
         </div>
       </div>
    </section>
  );
};

const MovieCard = React.memo<{ movie: Movie; onSelect: (m: Movie) => void; isMobile: boolean; variant: CardVariant; index: number }>(({ movie, onSelect, isMobile, variant, index }) => {
  const [imgError, setImgError] = useState(false);
  const [usePosterArt, setUsePosterArt] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [ viewed, setViewed ] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const { watchlist, recentlyWatched, continueWatching, triggerWatchlistAction } = useAuth();
  const { cardDensity, cornerStyle, reducedMotion, glassSheen, showCardMeta, hideWatchedContent, useImageLogos } = useBrand();
  const { logoPath, loading: logoLoading } = useTitleLogoState(movie.tmdb_id || movie.id, movie.type, Boolean(useImageLogos));

  // Pop-in animation when card enters viewport.
  // NOTE: must be declared before the early return below so hook order stays stable.
  useEffect(() => {
    const el = cardRef.current;
    if (viewed || !el || typeof IntersectionObserver === 'undefined') {
      if (!viewed) setViewed(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setViewed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.05, rootMargin: '0px 0px -20px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [viewed]);

  const isInWatchlist = watchlist.some(m => m.id === movie.id);
  const isWatched = hideWatchedContent && [...recentlyWatched, ...continueWatching].some(
    (m: any) => m?.id === movie.id || m?.tmdb_id === movie.tmdb_id
  );

  if (isWatched) return null;

  const isLandscape = variant === 'landscape';
  const isRanked = variant === 'ranked';

  const sizeClass = isLandscape
    ? 'w-[250px] min-w-[250px] md:w-[350px] md:min-w-[350px]'
    : isRanked
      ? 'w-[186px] min-w-[186px] md:w-[248px] md:min-w-[248px]'
      : cardDensity === 'Compact'
        ? 'w-[150px] min-w-[150px] md:w-[210px] md:min-w-[210px]'
        : cardDensity === 'Cinematic'
          ? 'w-[210px] min-w-[210px] md:w-[290px] md:min-w-[290px]'
          : 'w-[160px] min-w-[160px] md:w-[232px] md:min-w-[232px]';

  const heightClass = getCardHeightClass(variant, cardDensity);

  const radiusClass = cornerStyle === 'Sharp'
    ? 'rounded-md'
    : cornerStyle === 'Pill'
      ? 'rounded-3xl'
      : 'rounded-2xl';

  const posterSrc = (movie.poster || '').startsWith('/') ? tmdb.getImage(movie.poster, 'w500') : (movie.poster || '');
  const backdropSrc = (movie.backdrop || '').startsWith('/') ? tmdb.getImage(movie.backdrop, 'w780') : (movie.backdrop || '');
  const artworkSrc = isLandscape && movie.backdrop && !usePosterArt ? backdropSrc : posterSrc;

  const watchlistButton = (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        triggerWatchlistAction(movie);
      }}
      aria-label={isInWatchlist ? "In Watchlist" : "Add to Watchlist"}
      className={`absolute top-3 right-3 z-30 w-9 h-9 rounded-full flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 ${
        isInWatchlist
          ? 'theme-btn-primary shadow-lg'
          : 'liquid-glass-pill text-white hover:scale-110'
      }`}
    >
      {isInWatchlist ? <Check size={16} strokeWidth={3} /> : <Plus size={16} strokeWidth={2.5} />}
    </button>
  );

  return (
    <div
      ref={cardRef}
      onClick={() => onSelect(movie)}
      className={`movie-card movie-card-hover-target relative ${sizeClass} flex-shrink-0 flex flex-col cursor-pointer group ${!isMobile && !reducedMotion ? 'motion-card' : ''} ${!reducedMotion ? 'movie-card-reveal' : ''} ${isRanked ? 'ranked-card' : ''} ${viewed ? 'movie-card--visible' : ''}`}
      style={{
        touchAction: 'pan-y',
        animationDelay: viewed && !reducedMotion ? `${Math.min(index % 8, 7) * 40}ms` : undefined,
      }}
    >
      {isRanked && (
        <span
          className="rank-number"
          style={{ animationDelay: `${Math.min(index, 13) * 55}ms` }}
          aria-hidden="true"
        >
          {index + 1}
        </span>
      )}
      <div
        className={`relative z-10 w-full ${heightClass} ${radiusClass} p-3 liquid-glass-card ${glassSheen ? 'liquid-sheen' : ''} overflow-hidden transition-all duration-500 group-hover:border-white/35`}
      >
        <div className={`relative w-full h-full ${cornerStyle === 'Sharp' ? 'rounded-[4px]' : cornerStyle === 'Pill' ? 'rounded-[20px]' : 'rounded-[12px]'} overflow-hidden bg-[#0e0e11]`}>
          {!loaded && <div className="absolute inset-0 z-0 bg-white/[0.04]" />}
          {!imgError && artworkSrc ? (
            <img
              src={artworkSrc}
              alt={movie.title}
              onError={() => {
                if (isLandscape && movie.backdrop && !usePosterArt) setUsePosterArt(true);
                else setImgError(true);
              }}
              onLoad={() => setLoaded(true)}
              draggable={false}
              loading="lazy"
              decoding="async"
              className={`w-full h-full object-cover pointer-events-none spoiler-sensitive transition-all duration-500 ${reducedMotion ? '' : 'group-hover:scale-105'} ${loaded ? 'opacity-100' : 'opacity-0'}`}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-zinc-900/50">
              <ImageOff size={32} className="text-white/20 mb-3" />
            </div>
          )}

          {isLandscape ? (
            <>
              <div className="absolute inset-0 z-10 bg-gradient-to-t from-black via-black/35 to-transparent" />
              <span className="absolute top-3 left-3 z-20 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest text-white/95 bg-black/60 border border-white/15">
                {movie.type === 'TV Show' ? 'Series' : movie.type}
              </span>
              <div className="absolute inset-x-0 bottom-0 z-20 px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/50 mb-1">
                  {movie.year} · {movie.rating.toFixed(1)} ★
                </p>
                {logoPath ? (
                  <img
                    src={tmdb.getImage(logoPath, 'w300')}
                    alt={movie.title}
                    loading="eager"
                    decoding="async"
                    draggable={false}
                    className="max-h-9 md:max-h-11 max-w-[85%] object-contain object-left drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] spoiler-sensitive"
                  />
                ) : logoLoading && useImageLogos ? (
                  <div className="h-8 md:h-9 w-36 max-w-[75%] rounded-md bg-white/10 animate-pulse" aria-hidden="true" />
                ) : (
                  <h3 className="text-sm md:text-base font-bold text-white line-clamp-2 spoiler-sensitive">
                    {movie.title}
                  </h3>
                )}
              </div>
              {watchlistButton}
              <div className="absolute inset-0 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-black/20 flex items-center justify-center">
                <div className="w-14 h-14 rounded-full liquid-glass-pill flex items-center justify-center text-white shadow-2xl transform scale-90 group-hover:scale-100 transition-transform duration-300">
                  <Play size={22} fill="currentColor" className="ml-0.5" />
                </div>
              </div>
            </>
          ) : (
            <>
              <span className="absolute top-3 left-3 z-20 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest text-white/95 liquid-glass-pill opacity-90 group-hover:opacity-100 transition-opacity">
                {movie.type === 'TV Show' ? 'Series' : movie.type}
              </span>
              {watchlistButton}
              <div className="absolute inset-0 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-black/25 flex items-center justify-center">
                <div className="w-14 h-14 rounded-full liquid-glass-pill flex items-center justify-center text-white shadow-2xl transform scale-90 group-hover:scale-100 transition-transform duration-300">
                  <Play size={24} fill="currentColor" className="ml-1" />
                </div>
              </div>
              {(showCardMeta || isRanked) && (
                <div className="absolute bottom-0 inset-x-0 z-20 px-4 py-3 bg-black/70 border-t border-white/15 transition-colors duration-300 group-hover:bg-black/85">
                  {logoPath ? (
                    <img
                      src={tmdb.getImage(logoPath, 'w300')}
                      alt={movie.title}
                      loading="eager"
                      decoding="async"
                      draggable={false}
                      className="max-h-7 md:max-h-9 max-w-full object-contain object-left drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] spoiler-sensitive"
                    />
                  ) : logoLoading && useImageLogos ? (
                    <div className="h-6 md:h-7 w-28 max-w-[80%] rounded-md bg-white/10 animate-pulse" aria-hidden="true" />
                  ) : (
                    <h3 className="text-xs md:text-sm font-semibold text-white line-clamp-1 spoiler-sensitive">
                      {movie.title}
                    </h3>
                  )}
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-white/70 mt-1">
                    <span>{movie.year}</span>
                    <span className="inline-flex items-center gap-1 text-white/90">
                      <Star size={12} style={{ fill: 'var(--fluid-theme, #8B5CF6)', color: 'var(--fluid-theme, #8B5CF6)' }} />
                      {movie.rating}
                    </span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
});

export default MovieRow;