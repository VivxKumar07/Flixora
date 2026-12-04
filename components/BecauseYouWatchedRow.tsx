
import React, { useState, useEffect, useRef } from 'react';
import { Movie } from '../types';
import { tmdb } from '../lib/tmdb';
import MovieRow from './MovieRow';
import { ChevronDown, Sparkles } from 'lucide-react';
import { motion as m, AnimatePresence } from 'framer-motion';

const motion = m as any;

interface BecauseYouWatchedRowProps {
  movie: any;
  history?: Movie[];
  onSelect: (m: Movie) => void;
}

const BecauseYouWatchedRow: React.FC<BecauseYouWatchedRowProps> = ({ movie: initialMovie, history = [], onSelect }) => {
  const [selectedMovie, setSelectedMovie] = useState<Movie>(initialMovie);
  const [recommendations, setRecommendations] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasEnteredView, setHasEnteredView] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  
  // Deduping logic for history so we don't show the same movie twice in the dropdown
  const uniqueHistory = React.useMemo(() => {
    const combined = [initialMovie, ...history].filter(Boolean);
    const map = new Map();
    combined.forEach(m => {
      if (m && m.id) map.set(String(m.id), m);
    });
    return Array.from(map.values());
  }, [initialMovie, history]);

  // Sync selectedMovie when uniqueHistory changes
  useEffect(() => {
    if (!selectedMovie) {
      setSelectedMovie(initialMovie);
      return;
    }

    const selectedId = String(selectedMovie.id);
    const isStillValid = uniqueHistory.some(m => String(m.id) === selectedId);
    
    // If current selected movie was removed from history, fallback to initialMovie
    if (!isStillValid) {
      setSelectedMovie(initialMovie);
    }
  }, [initialMovie, uniqueHistory, selectedMovie]);

  useEffect(() => {
    const fetchRecs = async () => {
      setLoading(true);
      try {
        const type = selectedMovie.type === 'TV Show' ? 'tv' : 'movie';
        const data = await tmdb.fetch(`/${type}/${selectedMovie.id}/recommendations`);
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
            description: item.overview || ''
          })).filter((m: Movie) => m.poster && m.backdrop);
          setRecommendations(normalized);
        }
      } catch (err) {
        console.error("Failed to fetch recommendations:", err);
      } finally {
        setLoading(false);
      }
    };

    if (selectedMovie && hasEnteredView) fetchRecs();
  }, [selectedMovie, hasEnteredView]);

  if (!selectedMovie) return null;

  const renderTitle = () => (
    <div className="flex items-baseline gap-1.5 lg:gap-2 because-selector relative z-40">
      <span className="whitespace-nowrap shrink-0">Because you watched</span> 
      <div className="relative min-w-0 flex-1">
        <button 
          onClick={() => uniqueHistory.length > 1 && setDropdownOpen(!dropdownOpen)}
          className="group flex items-center gap-1.5 text-2xl md:text-3xl font-bold tracking-tight text-white outline-none focus:outline-none relative z-40 cursor-pointer max-w-full"
        >
          <span className="underline decoration-2 underline-offset-4 decoration-white/40 transition-colors duration-300 truncate">
            {selectedMovie.title}
          </span> 
          {uniqueHistory.length > 1 && (
            <ChevronDown className={`w-5 h-5 text-white/50 group-hover:text-white transition-all duration-300 shrink-0 ${dropdownOpen ? 'rotate-180' : ''}`} />
          )}
        </button>
        <AnimatePresence>
          {dropdownOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setDropdownOpen(false)} />
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="absolute top-full left-0 mt-2 min-w-[200px] max-w-full bg-[#181322] border border-[#302741] shadow-2xl rounded-xl z-50 overflow-hidden"
              >
                <div className="max-h-60 overflow-y-auto custom-scrollbar">
                  {uniqueHistory.map(histMovie => (
                    <button
                      key={histMovie.id}
                      onClick={() => {
                        setSelectedMovie(histMovie);
                        setDropdownOpen(false);
                      }}
                      className={`w-full text-left px-4 py-3 text-sm transition-colors duration-200 truncate ${histMovie.id === selectedMovie.id ? 'bg-[#251e32] text-white font-medium' : 'text-white/70 hover:bg-[#251e32] hover:text-white'}`}
                    >
                      {histMovie.title}
                    </button>
                  ))}
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </div>
  );

  return (
    <motion.div 
      onViewportEnter={() => setHasEnteredView(true)}
      viewport={{ once: true, margin: "400px" }}
      className="gpu-render optimize-v-render min-h-[300px]"
    >
      {recommendations.length > 0 || loading ? (
        <MovieRow 
          title={renderTitle()}
          initialMovies={recommendations}
          onSelect={onSelect}
          hideSeeMore={true}
          isLoading={loading}
          id={`recs-${selectedMovie.id}`}
        />
      ) : null}
    </motion.div>
  );
};

export default BecauseYouWatchedRow;
