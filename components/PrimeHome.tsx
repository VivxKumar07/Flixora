
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Plus, Info, ChevronRight, ImageOff } from 'lucide-react';
import { Movie } from '../types';
import MovieRow from './MovieRow';

interface PrimeHomeProps {
  movies: Movie[];
  onPlay: (m: Movie) => void;
  onSelect: (m: Movie) => void;
}

const PrimeHome: React.FC<PrimeHomeProps> = ({ movies, onPlay, onSelect }) => {
  const [heroImgError, setHeroImgError] = useState(false);
  const hero = movies[movies.length - 1] || movies[0];

  return (
    <div className="bg-[#00050d] min-h-screen text-white font-sans selection:bg-[#00A8E1] overflow-x-hidden">
      {/* Prime Top Nav */}
      <nav className="fixed top-0 left-0 w-full h-20 px-10 flex items-center justify-start gap-12 z-[100] bg-[#1a242f]/95 backdrop-blur-md border-b border-white/5">
        <img 
          src="https://i.ibb.co/HfHqgPfM/primevideo.png" 
          alt="Prime" 
          className="h-7 object-contain" 
        />
        <div className="hidden lg:flex items-center gap-8 text-[14px] font-bold text-white/60">
          <span className="text-white border-b-2 border-[#00A8E1] pb-1 translate-y-[2px]">Home</span>
          <span className="hover:text-white transition-colors cursor-pointer">Store</span>
          <span className="hover:text-white transition-colors cursor-pointer">Categories</span>
        </div>
      </nav>

      {/* Prime Hero Banner */}
      <div className="relative w-full h-[75vh] pt-24 px-8">
        <div className="w-full h-full rounded-3xl overflow-hidden relative shadow-2xl bg-zinc-900/40">
           <div className="absolute inset-0 bg-zinc-800 animate-pulse skeleton-box" />
           {!heroImgError ? (
             <img 
              src={hero.backdrop} 
              onError={() => setHeroImgError(true)}
              className="w-full h-full object-cover transition-opacity duration-700 opacity-0 relative z-10" 
              alt="" 
              onLoad={(e) => {
                (e.target as HTMLImageElement).classList.remove('opacity-0');
                (e.target as HTMLImageElement).classList.add('opacity-100');
                (e.target as HTMLImageElement).previousElementSibling?.remove();
              }}
             />
           ) : (
             <div className="relative z-10 w-full h-full flex flex-col items-center justify-center">
                <ImageOff size={48} className="text-white/10 mb-4" />
                <h2 className="text-4xl font-black text-white/20 uppercase">{hero.title}</h2>
             </div>
           )}
           <div className="absolute inset-0 bg-gradient-to-r from-[#00050d] via-[#00050d]/40 to-transparent z-10" />
           
           <div className="absolute inset-y-0 left-16 flex flex-col justify-center max-w-xl z-20">
              <h2 className="text-[#00A8E1] font-black tracking-[0.3em] text-[10px] mb-4 uppercase">PRIME VIDEO EXCLUSIVE</h2>
              <h1 className="text-6xl font-black mb-6 leading-tight drop-shadow-2xl">{hero.title}</h1>
              <p 
                className="text-lg text-white/70 mb-10 leading-relaxed"
                style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
              >
                {hero.description}
              </p>
              <div className="flex items-center gap-6">
                 <button 
                   onClick={() => onPlay(hero)}
                   className="w-16 h-16 bg-white rounded-full flex items-center justify-center hover:scale-110 transition-transform shadow-[0_0_30px_rgba(255,255,255,0.2)]"
                 >
                   <Play fill="black" size={28} className="ml-1" />
                 </button>
                 <div className="flex flex-col">
                    <span className="font-black text-sm uppercase tracking-widest">Start Watching</span>
                    <span className="text-[#00A8E1] text-[10px] font-black uppercase tracking-widest mt-1">Included with Prime</span>
                 </div>
              </div>
           </div>
        </div>
      </div>

      {/* Prime Content Rows */}
      <div className="px-8 py-16 space-y-20 pb-32">
         <div className="space-y-6">
           <div className="flex items-center gap-2 pl-4 group cursor-pointer w-fit">
              <h3 className="text-2xl font-black">Watch Next</h3>
              <ChevronRight size={24} className="text-[#00A8E1] group-hover:translate-x-1 transition-transform" />
           </div>
           {/* Changed movies to initialMovies */}
           <MovieRow title="" initialMovies={movies} onSelect={onSelect} />
         </div>
         
         <div className="space-y-6">
           <div className="flex items-center gap-2 pl-4 text-[#00A8E1] group cursor-pointer w-fit">
              <h3 className="text-2xl font-black text-white">Recommended Movies</h3>
              <ChevronRight size={24} className="group-hover:translate-x-1 transition-transform" />
           </div>
           {/* Changed movies to initialMovies */}
           <MovieRow title="" initialMovies={[...movies].reverse()} onSelect={onSelect} />
         </div>
      </div>
    </div>
  );
};

export default PrimeHome;
