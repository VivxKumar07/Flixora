
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Info, ImageOff } from 'lucide-react';
import { Movie } from '../types';
import MovieRow from './MovieRow';

interface NetflixHomeProps {
  movies: Movie[];
  onPlay: (m: Movie) => void;
  onSelect: (m: Movie) => void;
}

const NetflixHome: React.FC<NetflixHomeProps> = ({ movies, onPlay, onSelect }) => {
  const [heroImgError, setHeroImgError] = useState(false);
  const hero = movies[3] || movies[0];

  return (
    <div className="bg-black min-h-screen text-white font-sans selection:bg-[#E50914] overflow-x-hidden">
      {/* Netflix Top Nav */}
      <nav className="absolute top-0 left-0 w-full h-20 px-12 flex items-center justify-start gap-12 z-[100] bg-gradient-to-b from-black via-black/40 to-transparent">
        <img 
          src="https://i.ibb.co/KSRPTsT/netflix.png" 
          alt="Netflix" 
          className="h-8 object-contain" 
        />
        <div className="hidden lg:flex items-center gap-6 text-sm font-medium text-white/70">
          <span className="text-white font-bold cursor-pointer">Home</span>
          <span className="hover:text-white transition-colors cursor-pointer">TV Shows</span>
          <span className="hover:text-white transition-colors cursor-pointer">Movies</span>
          <span className="hover:text-white transition-colors cursor-pointer">New & Popular</span>
          <span className="hover:text-white transition-colors cursor-pointer">My List</span>
        </div>
      </nav>

      {/* Netflix Hero */}
      <div className="relative w-full h-[75vh] md:h-[85vh] bg-[#050505]">
        <div className="absolute inset-0 bg-zinc-800 animate-pulse skeleton-box" />
        {!heroImgError ? (
          <img 
            src={hero.backdrop} 
            onError={() => setHeroImgError(true)}
            className="w-full h-full object-cover transition-opacity duration-700 opacity-0 relative z-10" 
            alt="" 
            style={{ filter: 'contrast(1.2) saturate(1.5) brightness(0.85) sepia(0.3)' }}
            onLoad={(e) => {
              (e.target as HTMLImageElement).classList.remove('opacity-0');
              (e.target as HTMLImageElement).classList.add('opacity-100');
              (e.target as HTMLImageElement).previousElementSibling?.remove();
            }}
          />
        ) : (
          <div className="relative z-10 w-full h-full flex flex-col items-center justify-center bg-zinc-900/50">
             <ImageOff size={48} className="text-white/10 mb-4" />
             <h2 className="text-4xl font-black text-white/20 uppercase">{hero.title}</h2>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/20 to-transparent z-10" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 via-40% to-transparent h-full z-10" />
        
        <div className="absolute bottom-[20%] left-12 max-w-xl z-20">
           <h1 className="text-7xl font-black mb-4 drop-shadow-2xl tracking-tighter">{hero.title}</h1>
           <p 
             className="text-lg font-medium mb-8 drop-shadow-lg text-white/80 leading-relaxed"
             style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
           >
             {hero.description}
           </p>
           <div className="flex items-center gap-4">
              <button 
                onClick={() => onPlay(hero)}
                className="flex items-center gap-3 px-10 py-3 bg-white/20 text-white rounded font-black hover:bg-white/30 transition-all backdrop-blur-xl text-xl border border-white/10 shadow-2xl"
              >
                <Play fill="white" size={24} /> Play
              </button>
              <button 
                onClick={() => onSelect(hero)}
                className="flex items-center gap-3 px-10 py-3 bg-white/20 text-white rounded font-black hover:bg-white/30 transition-all backdrop-blur-xl text-xl border border-white/10"
              >
                <Info size={24} /> See More
              </button>
           </div>
        </div>
      </div>

      {/* Netflix Content Rows */}
      <div className="relative z-20 -mt-40 space-y-16 pb-32">
         {/* Changed movies to initialMovies */}
         <MovieRow title="Popular on Netflix" initialMovies={movies} onSelect={onSelect} />
         <MovieRow title="Trending Now" initialMovies={[...movies].reverse()} onSelect={onSelect} />
         <MovieRow title="TV Dramas" initialMovies={movies.filter(m => m.type === 'TV Show')} onSelect={onSelect} />
      </div>
    </div>
  );
};

export default NetflixHome;
