import React, { useState, useEffect, useRef, useCallback, memo } from 'react';
import { Star, ImageOff, Play } from 'lucide-react';
import { Movie } from '../types';
import { tmdb } from '../lib/tmdb';
import { useBrand } from './BrandContext';
import { useAuth } from './AuthContext';
import { useTitleLogoState } from '../hooks/useTitleLogo';

interface SearchResultsGridProps {
  initialMovies: Movie[];
  params: Record<string, string> | null;
  onSelectMovie: (movie: Movie) => void;
}

const paramsKey = (p: Record<string, string> | null) => {
  if (!p) return '';
  return JSON.stringify(
    Object.entries(p)
      .filter(([key]) => key !== '_refresh')
      .sort(([a], [b]) => a.localeCompare(b))
  );
};

const isAnimeQuery = (p: Record<string, string> | null) =>
  p?.with_original_language === 'ja' &&
  String(p.with_genres || '')
    .split(/[|,]/)
    .map((id) => id.trim())
    .includes('16');

const normalizedType = (item: any, p: Record<string, string> | null, endpoint: string): Movie['type'] => {
  if (isAnimeQuery(p) || item.type === 'Anime') return 'Anime';
  return item.media_type === 'tv' || p?.type === 'tv' || (!p?.query && endpoint === '/discover/tv') || item.first_air_date
    ? 'TV Show'
    : 'Movie';
};

interface GridCardProps {
  movie: Movie;
  idx: number;
  onSelectMovie: (movie: Movie) => void;
  glassSheen: boolean;
  showCardMeta: boolean;
  reducedMotion: boolean;
  useImageLogos: boolean;
}

const GridCard = memo<GridCardProps>(({
  movie,
  idx,
  onSelectMovie,
  glassSheen,
  showCardMeta,
  reducedMotion,
  useImageLogos,
}) => {
  const [posterLoaded, setPosterLoaded] = useState(false);
  const [posterError, setPosterError] = useState(false);
  const { logoPath, loading: logoLoading } = useTitleLogoState(
    movie.tmdb_id || movie.id,
    movie.type,
    Boolean(useImageLogos && showCardMeta)
  );

  // Stagger smoothly per batch of 12 so every newly appended page pops in gracefully
  const staggerDelay = reducedMotion ? 0 : (idx % 12) * 28;
  const isAboveFold = idx < 12;

  return (
    <div
      onClick={() => onSelectMovie(movie)}
      className={`group cursor-pointer gpu-render optimize-v-render ${
        !reducedMotion ? 'movie-card movie-card-reveal movie-card--visible hover:-translate-y-1.5 hover:scale-[1.03] hover:z-30' : ''
      }`}
      style={{
        animationDelay: `${staggerDelay}ms`,
        transition: reducedMotion ? undefined : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      <div
        className={`relative aspect-[2/3] rounded-2xl p-2.5 md:p-3 liquid-glass-card ${
          glassSheen ? 'liquid-sheen' : ''
        } overflow-hidden transition-colors duration-300 group-hover:border-white/35`}
      >
        <div className="relative w-full h-full rounded-[12px] overflow-hidden bg-[#0e0e11]">
          {!posterLoaded && !posterError && (
            <div className="absolute inset-0 bg-white/[0.04] animate-pulse" />
          )}

          {movie.poster && !posterError ? (
            <img
              src={tmdb.getImage(movie.poster, 'w342')}
              alt={movie.title}
              loading={isAboveFold ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
              onLoad={() => setPosterLoaded(true)}
              onError={() => setPosterError(true)}
              className={`w-full h-full object-cover spoiler-sensitive transition-all duration-300 ${
                reducedMotion ? '' : 'group-hover:scale-105'
              } ${posterLoaded ? 'opacity-100' : 'opacity-0'}`}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-zinc-900/50">
              <ImageOff size={24} className="text-white/15" />
            </div>
          )}

          {/* Lightweight pill (no expensive per-card backdrop-filter blur) */}
          <span className="absolute top-2.5 left-2.5 z-20 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest text-white/95 bg-black/70 border border-white/15">
            {movie.type === 'TV Show' ? 'Series' : movie.type}
          </span>

          {/* Hover Play Overlay (no backdrop-filter blur) */}
          <div className="absolute inset-0 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-black/25 flex items-center justify-center pointer-events-none">
            <div className="w-14 h-14 rounded-full bg-black/70 border border-white/25 flex items-center justify-center text-white shadow-2xl transform scale-90 group-hover:scale-100 transition-transform duration-200">
              <Play size={22} fill="currentColor" className="ml-0.5" />
            </div>
          </div>

          {/* Fast, crisp footer without per-card backdrop-blur */}
          {showCardMeta && (
            <div className="absolute bottom-0 inset-x-0 z-20 px-3.5 py-2.5 bg-gradient-to-t from-black/95 via-black/80 to-black/40 border-t border-white/10">
              {logoPath ? (
                <img
                  src={tmdb.getImage(logoPath, 'w300')}
                  alt={movie.title}
                  loading={isAboveFold ? 'eager' : 'lazy'}
                  decoding="async"
                  draggable={false}
                  className="max-h-7 md:max-h-8 max-w-full object-contain object-left drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] spoiler-sensitive"
                />
              ) : logoLoading && useImageLogos ? (
                <div className="h-5 md:h-6 w-24 max-w-[78%] rounded bg-white/10 animate-pulse" aria-hidden="true" />
              ) : (
                <h3 className="text-xs md:text-sm font-semibold text-white line-clamp-1 spoiler-sensitive">
                  {movie.title}
                </h3>
              )}
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-white/70 mt-1">
                <span>{movie.year}</span>
                <span className="inline-flex items-center gap-1 text-white/90">
                  <Star
                    size={12}
                    style={{
                      fill: 'var(--fluid-theme, #F5C86B)',
                      color: 'var(--fluid-theme, #F5C86B)',
                    }}
                  />
                  {movie.rating}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
GridCard.displayName = 'GridCard';

const getGridCols = (width: number): number => {
  if (width >= 1280) return 6; // xl:grid-cols-6
  if (width >= 1024) return 5; // lg:grid-cols-5
  if (width >= 768) return 4;  // md:grid-cols-4
  if (width >= 640) return 3;  // sm:grid-cols-3
  return 2;                    // grid-cols-2
};

const SearchResultsGrid: React.FC<SearchResultsGridProps> = ({ initialMovies, params, onSelectMovie }) => {
  const { glassSheen, showCardMeta, reducedMotion, hideWatchedContent, useImageLogos } = useBrand();
  const { recentlyWatched, continueWatching } = useAuth();
  const [movies, setMovies] = useState<Movie[]>(initialMovies);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [cols, setCols] = useState<number>(() =>
    typeof window !== 'undefined' ? getGridCols(window.innerWidth) : 6
  );
  const observerRef = useRef<IntersectionObserver | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const lastParamsKeyRef = useRef<string | null>(null);
  const initialMoviesRef = useRef(initialMovies);

  useEffect(() => {
    const onResize = () => setCols(getGridCols(window.innerWidth));
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (initialMovies === initialMoviesRef.current) return;
    initialMoviesRef.current = initialMovies;
    if (initialMovies.length > 0) {
      setMovies(initialMovies);
      setPage(1);
      setHasMore(true);
      lastParamsKeyRef.current = params ? paramsKey(params) : null;
    }
  }, [initialMovies, params]);

  useEffect(() => {
    if (!params) {
      lastParamsKeyRef.current = null;
      return;
    }
    const key = paramsKey(params);
    if (key === lastParamsKeyRef.current) return;

    lastParamsKeyRef.current = key;
    setMovies([]);
    setPage(1);
    setHasMore(true);
    loadFirstPage(params);
  }, [params]);

  const loadFirstPage = async (newParams: Record<string, string>) => {
    setLoading(true);
    try {
      const endpoint = newParams.query
        ? '/search/multi'
        : newParams.type === 'tv'
        ? '/discover/tv'
        : '/discover/movie';
      const fetchParams: Record<string, string> = { ...newParams, page: '1' };
      delete fetchParams['type'];
      const data = await tmdb.fetch(endpoint, fetchParams);

      if (data && data.results) {
        const normalized = data.results
          .filter((item: any) => item.media_type !== 'person')
          .map((item: any) => ({
            id: item.id,
            tmdb_id: item.id,
            title: item.title || item.name || 'Untitled',
            poster: item.poster_path || '',
            backdrop: item.backdrop_path || '',
            rating: Number(item.vote_average?.toFixed(1)) || 0,
            year: (item.release_date || item.first_air_date || '').split('-')[0] || 'N/A',
            type: normalizedType(item, newParams, endpoint),
            release_date: item.release_date || item.first_air_date || '',
            description: item.overview || '',
            votes: item.vote_count || 0,
          }))
          .filter((m: Movie) => (newParams.query ? Boolean(m.poster) : Boolean(m.poster && m.backdrop)));

        const today = new Date().toISOString().split('T')[0];
        const filtered = normalized.filter((m: Movie) => !m.release_date || m.release_date <= today);

        const unique = Array.from(new Map(filtered.map((m: any) => [m.id, m])).values());
        setMovies(unique as Movie[]);
        setPage(1);

        if (data.page >= data.total_pages || 1 >= 10) setHasMore(false);
      } else {
        setHasMore(false);
      }
    } catch (err) {
      console.error('Search results fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchMore = useCallback(async () => {
    if (loading || !hasMore || !params) return;
    setLoading(true);
    try {
      const endpoint = params.query
        ? '/search/multi'
        : params.type === 'tv'
        ? '/discover/tv'
        : '/discover/movie';
      const nextPage = page + 1;
      const fetchParams: Record<string, string> = { ...params, page: nextPage.toString() };
      delete fetchParams['type'];
      const data = await tmdb.fetch(endpoint, fetchParams);

      if (data && data.results) {
        const normalized = data.results
          .filter((item: any) => item.media_type !== 'person')
          .map((item: any) => ({
            id: item.id,
            tmdb_id: item.id,
            title: item.title || item.name || 'Untitled',
            poster: item.poster_path || '',
            backdrop: item.backdrop_path || '',
            rating: Number(item.vote_average?.toFixed(1)) || 0,
            year: (item.release_date || item.first_air_date || '').split('-')[0] || 'N/A',
            type: normalizedType(item, params, endpoint),
            release_date: item.release_date || item.first_air_date || '',
            description: item.overview || '',
            votes: item.vote_count || 0,
          }))
          .filter((m: Movie) => (params.query ? Boolean(m.poster) : Boolean(m.poster && m.backdrop)));

        const today = new Date().toISOString().split('T')[0];
        const filtered = normalized.filter((m: Movie) => !m.release_date || m.release_date <= today);

        setMovies((prev) => {
          const combined = [...prev, ...filtered];
          return Array.from(new Map(combined.map((m: any) => [m.id, m])).values());
        });
        setPage(nextPage);

        if (data.page >= data.total_pages || nextPage >= 10) setHasMore(false);
      }
    } catch (err) {
      console.error('Search results fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [params, page, loading, hasMore]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading) {
          fetchMore();
        }
      },
      { rootMargin: '500px' }
    );
    if (loadMoreRef.current) observer.observe(loadMoreRef.current);
    observerRef.current = observer;
    return () => observer.disconnect();
  }, [fetchMore, hasMore, loading]);

  const filteredMovies = hideWatchedContent
    ? movies.filter(
        (movie) =>
          ![...recentlyWatched, ...continueWatching].some(
            (watched: any) => watched?.id === movie.id || watched?.tmdb_id === movie.tmdb_id
          )
      )
    : movies;

  // Keep every row completely filled while more pages are available so new cards
  // always arrive in clean full rows without leaving empty gaps in earlier rows.
  const visibleMovies =
    hasMore && filteredMovies.length >= cols
      ? filteredMovies.slice(0, Math.floor(filteredMovies.length / cols) * cols)
      : filteredMovies;

  // Skeleton count always completes full rows cleanly.
  const skeletonCount = loading
    ? visibleMovies.length === 0
      ? cols * 2
      : cols
    : 0;

  return (
    <div className="px-6 md:px-16 pb-24">
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5 md:gap-7">
        {visibleMovies.map((movie, idx) => (
          <GridCard
            key={movie.id}
            movie={movie}
            idx={idx}
            onSelectMovie={onSelectMovie}
            glassSheen={glassSheen}
            showCardMeta={showCardMeta}
            reducedMotion={reducedMotion}
            useImageLogos={useImageLogos}
          />
        ))}
        {skeletonCount > 0 &&
          Array.from({ length: skeletonCount }).map((_, i) => (
            <div
              key={`loader-${i}`}
              className="aspect-[2/3] rounded-2xl bg-white/[0.03] border border-white/5 animate-pulse"
            />
          ))}
      </div>
      {hasMore && <div ref={loadMoreRef} className="h-12 w-full mt-14" />}
    </div>
  );
};

export default SearchResultsGrid;
