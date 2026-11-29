
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion as m, AnimatePresence } from 'framer-motion';
import { Clock, Calendar, ImageOff, ChevronLeft, ChevronRight } from 'lucide-react';
import { Movie } from '../types';
import { tmdb } from '../lib/tmdb';
import { useBrand } from './BrandContext';
import { useNetworkSpeed } from '../hooks/useNetworkSpeed';

const motion = m as any;

interface ComingSoonRowProps {
  onSelect: (movie: Movie) => void;
  existingMovies?: Movie[];
}

const ComingSoonRow: React.FC<ComingSoonRowProps> = ({ onSelect, existingMovies = [] }) => {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasEnteredView, setHasEnteredView] = useState(false);
  const isFetched = useRef(false);
  const { config } = useBrand();
  const scrollRef = useRef<HTMLDivElement>(null);
  const networkSpeed = useNetworkSpeed();
  const [scrollLeftPos, setScrollLeftPos] = useState(0);
  const [isAtEnd, setIsAtEnd] = useState(false);
  const [canScroll, setCanScroll] = useState(false);

  useEffect(() => {
    const fetchUpcoming = async () => {
      if (isFetched.current) return;
      setLoading(true);
      try {
        const data = await tmdb.fetch('/movie/upcoming', { region: 'US' });
        if (data && data.results) {
          // Get current date at start of day for strict comparison
          const now = new Date();
          now.setHours(0, 0, 0, 0);
          
          const existingIds = new Set(existingMovies.map(m => m.id));
          
          const processed = data.results
            .map((item: any) => ({
              id: item.id,
              tmdb_id: item.id,
              title: item.title || 'Untitled',
              poster: item.poster_path || '',
              backdrop: item.backdrop_path || '',
              rating: Number(item.vote_average?.toFixed(1)) || 0,
              votes: item.vote_count || 0,
              year: (item.release_date || '').split('-')[0] || 'N/A',
              release_date: item.release_date,
              genres: [],
              description: item.overview || '',
              type: 'Movie' as const
            }))
            .filter((m: Movie) => {
              if (!m.poster || !m.release_date) return false;
              
              const releaseDate = new Date(m.release_date);
              const releaseYear = parseInt(m.year);
              
              // HEURISTIC: Accurate coming soon content usually has 0 rating and is in the current/future year (2026+)
              const isAccurateUpcoming = m.rating === 0 && releaseYear >= 2026;
              const isFuture = releaseDate > now;
              
              return isFuture && isAccurateUpcoming && !existingIds.has(m.id);
            });

          // Fetch specific release dates to distinguish between "Paid Previews" and "Public/Theatrical" release.
          const detailedMovies = await Promise.all(
            processed.slice(0, 15).map(async (m) => {
              try {
                const releaseData = await tmdb.fetch(`/movie/${m.id}/release_dates`);
                if (releaseData && releaseData.results) {
                  const usRelease = releaseData.results.find((r: any) => r.iso_3166_1 === 'US' || r.iso_3166_1 === 'IN');
                  if (usRelease) {
                    const theatrical = usRelease.release_dates.find((rd: any) => rd.type === 3);
                    if (theatrical) {
                      return { ...m, release_date: theatrical.release_date.split('T')[0] };
                    }
                  }
                }
                return m;
              } catch {
                return m;
              }
            })
          );

          const sorted = detailedMovies.sort((a, b) => {
            const dateA = new Date(a.release_date!).getTime();
            const dateB = new Date(b.release_date!).getTime();
            const nowTime = now.getTime();
            const fortyEightHours = 48 * 60 * 60 * 1000;

            const isUrgentA = (dateA - nowTime) < fortyEightHours;
            const isUrgentB = (dateB - nowTime) < fortyEightHours;

            if (isUrgentA && !isUrgentB) return -1;
            if (!isUrgentA && isUrgentB) return 1;
            
            return dateA - dateB;
          });

          setMovies(sorted);
          isFetched.current = true;
        }
      } catch (err) {
        console.error("Failed to fetch upcoming movies:", err);
      } finally {
        setLoading(false);
      }
    };
    if (hasEnteredView && !isFetched.current) fetchUpcoming();
  }, [existingMovies, hasEnteredView]);

  const checkScroll = useCallback(() => {
    if (scrollRef.current) {
      const { scrollLeft, clientWidth, scrollWidth } = scrollRef.current;
      setScrollLeftPos(scrollLeft);
      setCanScroll(scrollWidth > clientWidth + 10);
      setIsAtEnd(Math.ceil(scrollLeft + clientWidth) >= scrollWidth - 10);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(checkScroll, 150);
    window.addEventListener('resize', checkScroll);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', checkScroll);
    };
  }, [movies, checkScroll]);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const { scrollLeft, clientWidth } = scrollRef.current;
      const scrollTo = direction === 'left' ? scrollLeft - clientWidth / 1.2 : scrollLeft + clientWidth / 1.2;
      scrollRef.current.scrollTo({ left: scrollTo, behavior: 'smooth' });
    }
  };

  if (!loading && movies.length === 0 && isFetched.current) return null;

  return (
    <motion.div 
      onViewportEnter={() => setHasEnteredView(true)}
      viewport={{ once: true, margin: "600px" }}
      className="px-4 md:px-6 py-8 relative group/row overflow-visible min-h-[300px] gpu-render optimize-v-render"
    >
      <div className="flex items-center justify-between mb-6 px-4">
        <h2 className="text-xl md:text-2xl font-black text-white flex items-center gap-4 tracking-tighter uppercase border-l-[5px] pl-4" style={{ borderColor: config.primary }}>
          Coming Soon on Flixora
        </h2>
      </div>

      <div className="relative group/row">
        {/* Left Navigation Area */}
        {canScroll && scrollLeftPos > 10 && (
          <div 
            onClick={() => scroll('left')}
            className="absolute left-0 top-0 h-full w-[50px] md:w-[70px] z-40 flex items-center justify-center cursor-pointer opacity-100 md:opacity-0 group-hover/row:opacity-100 transition-all duration-300 pointer-events-auto bg-black/60 backdrop-blur-sm rounded-r-xl"
          >
            <ChevronLeft size={56} className="text-white drop-shadow-lg" />
          </div>
        )}

        {/* Right Navigation Area */}
        {canScroll && !isAtEnd && (
          <div 
            onClick={() => scroll('right')}
            className="absolute right-0 top-0 h-full w-[50px] md:w-[70px] z-40 flex items-center justify-center cursor-pointer opacity-100 md:opacity-0 group-hover/row:opacity-100 transition-all duration-300 pointer-events-auto bg-black/60 backdrop-blur-sm rounded-l-xl"
          >
            <ChevronRight size={56} className="text-white drop-shadow-lg" />
          </div>
        )}

        <div 
          ref={scrollRef}
          onScroll={checkScroll}
          className="flex gap-4 overflow-x-auto py-4 px-4 md:px-16 -my-4 custom-scrollbar overflow-y-hidden"
          style={{ scrollBehavior: 'smooth', touchAction: 'pan-y' }}
        >
          {movies.map((movie, idx) => (
            <ComingSoonCard key={movie.id} movie={movie} onSelect={onSelect} index={idx} />
          ))}
        </div>
      </div>
    </motion.div>
  );
};

const ComingSoonCard: React.FC<{ movie: Movie; onSelect: (m: Movie) => void; index?: number }> = ({ movie, onSelect, index = 0 }) => {
  const [timeLeft, setTimeLeft] = useState<string | null>(null);
  const [isUrgent, setIsUrgent] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const { config } = useBrand();

  useEffect(() => {
    if (!movie.release_date) return;

    const targetDate = new Date(movie.release_date);
    
    const updateTimer = () => {
      const now = new Date();
      const diff = targetDate.getTime() - now.getTime();

      if (diff <= 0) {
        setTimeLeft("Released");
        setIsUrgent(false);
        return;
      }

      const fortyEightHours = 48 * 60 * 60 * 1000;

      if (diff < fortyEightHours) {
        setIsUrgent(true);
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        setTimeLeft(`${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
      } else {
        setIsUrgent(false);
        const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
        setTimeLeft(`Coming ${targetDate.toLocaleDateString(undefined, options)}`);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [movie.release_date]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.05 }}
      transition={{ 
        duration: 0.8, 
        delay: (index % 10) * 0.04,
        ease: [0.16, 1, 0.3, 1] 
      }}
      whileHover={{ scale: 1.05, y: -5 }}
      onClick={() => onSelect(movie)}
      className="relative min-w-[140px] md:min-w-[210px] h-[240px] md:h-[330px] rounded-2xl overflow-hidden cursor-pointer group shadow-2xl border border-white/5 bg-zinc-900 will-change-[transform,opacity]"
    >
      {!loaded && <div className="absolute inset-0 z-0 bg-white/[0.03]" />}
      <img 
        src={tmdb.getImage(movie.poster, 'w500')} 
        alt={movie.title}
        onLoad={() => setLoaded(true)}
        className={`w-full h-full object-cover transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
      
      <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-60" />

      {/* Ribbon */}
      <div className="absolute bottom-0 left-0 right-0 p-3">
        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl backdrop-blur-md border ${isUrgent ? 'bg-red-500/20 border-red-500/40' : 'bg-white/10 border-white/20'}`}
        >
          {isUrgent ? (
            <Clock size={14} className="text-red-400 animate-pulse" />
          ) : (
            <Calendar size={14} className="text-white/60" />
          )}
          <span className={`text-[10px] md:text-[12px] font-black uppercase tracking-widest ${isUrgent ? 'text-red-400' : 'text-white'}`}>
            {timeLeft}
          </span>
        </motion.div>
      </div>

      {/* Hover Info */}
      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center p-4 text-center">
        <p className="text-white/60 text-[10px] line-clamp-3">{movie.description}</p>
      </div>
    </motion.div>
  );
};

export default ComingSoonRow;
