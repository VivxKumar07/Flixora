
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion as m, AnimatePresence } from 'framer-motion';
import { X, Star, ImageOff, Filter, ChevronRight } from 'lucide-react';
import { Movie } from '../types';
import { tmdb } from '../lib/tmdb';
import { useBrand } from './BrandContext';
import { useNetworkSpeed } from '../hooks/useNetworkSpeed';

const motion = m as any;

interface CategoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  label: string;
  params: Record<string, string>;
  endpoint?: string;
  onSelectMovie: (movie: Movie) => void;
}

const CategoryDrawer: React.FC<CategoryDrawerProps> = ({ isOpen, onClose, label, params, endpoint, onSelectMovie }) => {
  const { config } = useBrand();
  const [movies, setMovies] = useState<Movie[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const networkSpeed = useNetworkSpeed();

  const fetchMovies = useCallback(async (pageNum: number, isNew: boolean = false) => {
    if (loading) return;
    setLoading(true);
    try {
      const fetchEndpoint = endpoint || (params.with_genres ? '/discover/movie' : '/trending/all/week');
      const data = await tmdb.fetch(fetchEndpoint, { ...params, page: pageNum.toString() });
      
      if (data && data.results) {
        const normalized = data.results.map((item: any) => ({
          id: item.id,
          tmdb_id: item.id,
          title: item.title || item.name || 'Untitled',
          poster: item.poster_path || '',
          backdrop: item.backdrop_path || '',
          rating: Number(item.vote_average?.toFixed(1)) || 0,
          year: (item.release_date || item.first_air_date || '').split('-')[0] || 'N/A',
          type: item.media_type === 'tv' || item.first_air_date ? 'TV Show' : 'Movie',
          release_date: item.release_date || item.first_air_date || ''
        })).filter((m: Movie) => m.poster && m.backdrop);

        const today = new Date().toISOString().split('T')[0];
        const filtered = normalized.filter((m: Movie) => {
          if (label === 'Coming Soon on Flixora') {
            return m.release_date && m.release_date > today;
          }
          return !m.release_date || m.release_date <= today;
        });

        if (isNew) {
          setMovies(filtered);
        } else {
          setMovies(prev => [...prev, ...filtered]);
        }
        
        if (data.page >= data.total_pages || pageNum >= 10) setHasMore(false);
      }
    } catch (err) {
      console.error("Drawer fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, [params, loading]);

  useEffect(() => {
    if (isOpen) {
      setMovies([]);
      setPage(1);
      setHasMore(true);
      fetchMovies(1, true);
    }
  }, [isOpen, params]);

  const handleScroll = () => {
    if (!scrollRef.current || loading || !hasMore) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    if (scrollTop + clientHeight >= scrollHeight - 300) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchMovies(nextPage);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[1500] bg-black/60 backdrop-blur-md"
          />

          {/* Drawer */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed top-0 right-0 h-full w-full lg:max-w-xl bg-[#141414] z-[1600] shadow-2xl flex flex-col border-l border-white/10"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-white/5 bg-[#141414]/80 backdrop-blur-2xl sticky top-0 z-10">
              <div className="flex items-center gap-4">
                <div className="p-2 rounded-lg bg-white/5 border border-white/10">
                  <Filter size={18} className="text-[var(--primary)]" />
                </div>
                <div>
                  <h2 className="text-lg md:text-xl font-black uppercase tracking-tight text-white">{label}</h2>
                  <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.2em]">Browsing Catalog</p>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="p-3 bg-white/5 hover:bg-white/10 rounded-2xl transition-all border border-white/5 text-white/40 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            {/* Content Area */}
            <div 
              ref={scrollRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto p-6 custom-scrollbar"
            >
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 pb-20">
                {movies.map((movie, idx) => {
                  const getReleaseStatus = () => {
                    if (!movie.release_date) return null;
                    const releaseDate = new Date(movie.release_date);
                    const now = new Date();
                    if (releaseDate > now) {
                      const diffTime = Math.abs(releaseDate.getTime() - now.getTime());
                      const diffHours = Math.ceil(diffTime / (1000 * 60 * 60));
                      if (diffHours <= 48) {
                        return `In ${diffHours} hours`;
                      } else {
                        return releaseDate.toLocaleDateString('en-US', { day: 'numeric', month: 'long' });
                      }
                    }
                    return null;
                  };
                  const releaseStatus = getReleaseStatus();
                  
                  return (
                  <motion.div
                    key={`${movie.id}-${idx}`}
                    initial={{ opacity: 0, y: 20, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ 
                      duration: 0.5,
                      delay: (idx % 12) * 0.03,
                      ease: [0.16, 1, 0.3, 1]
                    }}
                    onClick={() => onSelectMovie(movie)}
                    className="group cursor-pointer space-y-2 transform-gpu"
                  >
                    <div className="aspect-[2/3] rounded-xl overflow-hidden relative border border-white/5 bg-zinc-900 shadow-lg">
                      {movie.poster ? (
                        <img 
                          src={tmdb.getImage(movie.poster, 'w342')} 
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 will-change-transform" 
                          alt="" 
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <ImageOff size={24} className="text-white/10" />
                        </div>
                      )}
                      {releaseStatus && (
                        <div className="absolute top-6 -right-16 w-48 bg-red-600 text-white text-[8px] font-black uppercase tracking-wider py-1 text-center transform rotate-45 shadow-lg z-20">
                          Coming Soon
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3">
                        <div className="flex items-center gap-1 text-[10px] font-black text-yellow-400">
                          {!releaseStatus && (
                            <><Star size={10} fill="currentColor" /> {movie.rating}</>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )})}

                {loading && movies.length > 0 && Array.from({ length: 6 }).map((_, i) => (
                  <div key={`loader-${i}`} className="aspect-[2/3] rounded-xl bg-white/[0.03] border border-white/5" />
                ))}
              </div>

              {!loading && movies.length === 0 && (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <ImageOff size={48} className="text-white/5 mb-6" />
                  <p className="text-white/20 text-xs font-black uppercase tracking-[0.3em]">No titles found</p>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default CategoryDrawer;
