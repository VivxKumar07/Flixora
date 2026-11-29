
import React from 'react';
import { motion as m } from 'framer-motion';
import { OTT_PLATFORMS } from '../constants';
import { useBrand } from './BrandContext';
import { BrandType } from '../types';

// Fix for Framer Motion type issue in this environment
const motion = m as any;

const OTTRow: React.FC = () => {
  const { setBrand, brand: currentBrand, config } = useBrand();

  return (
    <div className={`px-6 md:px-16 pt-12 md:pt-20 pb-4 md:pb-12 relative overflow-visible`}>
      <div className="flex flex-col items-center mb-2 md:mb-4">
        <h3 className="text-[10px] md:text-[12px] font-black text-white/40 tracking-[0.25em] uppercase mb-2 md:mb-4 whitespace-nowrap text-center px-4">
          EXPAND YOUR VIEWING EXPERIENCE
        </h3>
        <div className="w-16 md:w-24 h-1 rounded-full" style={{ backgroundColor: config.primary }} />
      </div>

      <div className="flex flex-nowrap md:flex-wrap items-center justify-start md:justify-center gap-6 md:gap-10 overflow-x-auto overflow-y-visible pt-10 pb-10 px-2 md:px-0 custom-scrollbar w-full">
        {OTT_PLATFORMS.map((ott, index) => (
          <motion.div 
            key={ott.id}
            initial={{ opacity: 0, y: 15, scale: 0.96 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ 
              duration: 0.4, 
              delay: index * 0.03,
              ease: [0.22, 1, 0.36, 1] 
            }}
            whileHover={{ scale: 1.1, y: -10, transition: { type: "spring", stiffness: 500, damping: 10, mass: 1 } }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setBrand(ott.id as BrandType)}
            className="movie-card-hover-target cursor-pointer group relative flex-shrink-0 z-10 hover:z-20"
          >
            <div 
              className={`w-20 h-20 md:w-32 md:h-32 rounded-xl md:rounded-2xl bg-[#141414] border flex items-center justify-center transition-all duration-700 overflow-hidden shadow-2xl ${
                currentBrand === ott.id 
                  ? 'border-white scale-110 grayscale-0' 
                  : 'border-white/5 grayscale group-hover:grayscale-0'
              }`}
              style={{ 
                boxShadow: currentBrand === ott.id ? `0 0 30px ${ott.color}66` : 'none',
              }}
            >
              {ott.id === 'Default' ? (
                <div className="flex items-center justify-center scale-[0.6] md:scale-[0.75] transition-all duration-700">
                  <span 
                    className={`text-xl md:text-3xl font-black uppercase transition-all duration-700 tracking-tight ${
                      (currentBrand === 'Default') 
                        ? 'text-white' 
                        : 'text-gray-400 group-hover:text-white'
                    }`}
                  >
                    FLIX<span style={{ color: currentBrand === 'Default' ? config.primary : config.primary + '88' }}>ORA</span>
                  </span>
                </div>
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#141414] overflow-hidden relative">
                  <img 
                    src={ott.logo} 
                    alt={ott.name} 
                    className={`w-full h-full transition-transform duration-500 ${
                      ott.id === 'SonyLIV' 
                        ? 'object-cover scale-[2.3] group-hover:scale-[2.5]' 
                        : 'object-contain group-hover:scale-[1.1]'
                    }`} 
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${ott.name}&background=111&color=fff&bold=true`;
                    }}
                  />
                </div>
              )}
              
              {currentBrand === ott.id && (
                <motion.div 
                  layoutId="ott-glow"
                  className="absolute inset-0 bg-white/5 z-0 pointer-events-none"
                />
              )}
            </div>
            <p 
              className={`mt-4 md:mt-6 text-center text-[9px] md:text-[12px] font-black uppercase tracking-[0.2em] transition-all duration-300 ${
                currentBrand === ott.id 
                  ? 'translate-y-0 scale-110 opacity-100' 
                  : 'opacity-40 group-hover:opacity-100 translate-y-1 text-white'
              }`}
              style={{ 
                color: currentBrand === ott.id ? ott.color : undefined 
              }}
            >
              {ott.name}
            </p>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default OTTRow;
