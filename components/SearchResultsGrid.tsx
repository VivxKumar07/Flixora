import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion as m } from 'framer-motion';
import { Star, ImageOff, ChevronRight, Play } from 'lucide-react';
import { Movie } from '../types';
import { tmdb } from '../lib/tmdb';

import { useNetworkSpeed } from '../hooks/useNetworkSpeed';
import { useBrand } from './BrandContext';
import { useAuth } from './AuthContext';

const motion = m as any;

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

const SearchResultsGrid: React.FC<SearchResultsGridProps> = ({ initialMovies, params, onSelectMovie }) => {
  const { glassSheen, showCardMeta, reducedMotion, hideWatchedContent } = useBrand();
  const { recentlyWatched, continueWatching } = useAuth();
  const [movies, setMovies] = useState<Movie[]>(initialMovies);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const lastParamsKeyRef = useRef<string | null>(null);
  const initialMoviesRef = useRef(initialMovies);
  const networkSpeed = useNetworkSpeed();

  // App prefetches the full page for the active view. When that list arrives,
  // adopt it directly instead of wiping the grid and fetching the same page
  // again (which caused the mock-results flash).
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
      const endpoint = newParams.query ? '/search/multi' : (newParams.type === 'tv' ? '/discover/tv' : '/discover/movie');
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
            votes: item.vote_count || 0
          }))
          .filter((m: Movie) => newParams.query ? Boolean(m.poster) : Boolean(m.poster && m.backdrop));

        const today = new Date().toISOString().split('T')[0];
        const filtered = normalized.filter((m: Movie) => {
          return !m.release_date || m.release_date <= today;
        });

        // Use filter to ensure uniqueness
        const unique = Array.from(new Map(filtered.map((m: any) => [m.id, m])).values());
        setMovies(unique as Movie[]);
        setPage(1);
        
        if (data.page >= data.total_pages || 1 >= 10) setHasMore(false);
      } else {
        setHasMore(false);
      }
    } catch (err) {
      console.error("Search results fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchMore = useCallback(async () => {
    if (loading || !hasMore || !params) return;
    setLoading(true);
    try {
      const endpoint = params.query ? '/search/multi' : (params.type === 'tv' ? '/discover/tv' : '/discover/movie');
      const nextPage = page + 1;
      // Clone params and remove 'type' so it doesn't get sent to TMDB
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
            votes: item.vote_count || 0
          }))
          .filter((m: Movie) => params.query ? Boolean(m.poster) : Boolean(m.poster && m.backdrop));

        const today = new Date().toISOString().split('T')[0];
        const filtered = normalized.filter((m: Movie) => {
          return !m.release_date || m.release_date <= today;
        });

        setMovies(prev => {
          const combined = [...prev, ...filtered];
          return Array.from(new Map(combined.map((m: any) => [m.id, m])).values());
        });
        setPage(nextPage);
        
        if (data.page >= data.total_pages || nextPage >= 10) setHasMore(false);
      }
    } catch (err) {
      console.error("Search results fetch error:", err);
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
      { rootMargin: '400px' }
    );
    if (loadMoreRef.current) observer.observe(loadMoreRef.current);
    observerRef.current = observer;
    return () => observer.disconnect();
  }, [fetchMore, hasMore, loading]);

  const visibleMovies = hideWatchedContent
    ? movies.filter((movie) => ![...recentlyWatched, ...continueWatching].some(
        (watched: any) => watched?.id === movie.id || watched?.tmdb_id === movie.tmdb_id
      ))
    : movies;

  return (
    <div className="px-8 md:px-16 pb-24">
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6 md:gap-8">
          {visibleMovies.map((movie, idx) => (
          <motion.div
            key={`${movie.id}-${idx}`}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.1, margin: "400px" }}
            transition={{ 
              duration: 0.5, 
              delay: (idx % 12) * 0.03,
              ease: [0.16, 1, 0.3, 1] 
            }}
            whileHover={reducedMotion ? undefined : { scale: 1.035, y: -8, zIndex: 50, transition: { type: "spring", stiffness: 360, damping: 22 } }}
            onClick={() => onSelectMovie(movie)}
            className="group cursor-pointer transform-gpu gpu-render optimize-v-render"
          >
            <div className={`relative aspect-[2/3] rounded-2xl p-3 liquid-glass-card ${glassSheen ? 'liquid-sheen' : ''} overflow-hidden transition-all duration-500 group-hover:border-white/35`}>
              <div className="relative w-full h-full rounded-12 overflow-hidden bg-[#0e0e11]">
                {movie.poster ? (
                  <img 
                    src={tmdb.getImage(movie.poster, 'w500')} 
                    className="w-full h-full object-cover spoiler-sensitive group-hover:scale-105 transition-transform duration-500 will-change-transform" 
                    alt={movie.title} 
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <ImageOff size={24} className="text-white/10" />
                  </div>
                )}

                <span className="absolute top-3 left-3 z-20 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest text-white/95 liquid-glass-pill opacity-90 group-hover:opacity-100 transition-opacity">
                  {movie.type === 'TV Show' ? 'Series' : movie.type}
                </span>

                <div className="absolute inset-0 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-black/25 flex items-center justify-center">
                  <div className="w-15 h-15 rounded-full liquid-glass-pill flex items-center justify-center text-white shadow-2xl transform scale-90 group-hover:scale-100 transition-transform duration-300">
                    <Play size={24} fill="currentColor" className="ml-1" />
                  </div>
                </div>

                {showCardMeta && (
                  <div className="absolute bottom-0 inset-x-0 z-20 px-4 py-3 backdrop-blur-md bg-black/55 border-t border-white/15 transition-all duration-300 group-hover:bg-black/70">
                    <h3 className="text-xs md:text-sm font-semibold text-white line-clamp-1 spoiler-sensitive">
                      {movie.title}
                    </h3>
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-white/70 mt-1">
                      <span>{movie.year}</span>
                      <span className="inline-flex items-center gap-1 text-white/90">
                        <Star size={12} style={{ fill: 'var(--fluid-theme, #8B5CF6)', color: 'var(--fluid-theme, #8B5CF6)' }} />
                        {movie.rating}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        ))}
        {loading && movies.length > 0 && Array.from({ length: 6 }).map((_, i) => (
          <div key={`loader-${i}`} className="aspect-[2/3] rounded-2xl bg-white/[0.03] border border-white/5" />
        ))}
      </div>
      {hasMore && <div ref={loadMoreRef} className="h-12 w-full mt-16" />}
    </div>
  );
};

export default SearchResultsGrid;