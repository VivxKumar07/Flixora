
import React, { useState, useEffect } from 'react';
import { motion as m, AnimatePresence } from 'framer-motion';
import { X, Bookmark, DownloadCloud, LogOut, User, Star, Play, Trash2, ImageOff, Pencil, Save, RotateCcw, ChevronLeft, Check } from 'lucide-react';
import { useAuth } from './AuthContext';
import { useBrand } from './BrandContext';
import { tmdb } from '../lib/tmdb';
import { PREDEFINED_AVATARS } from '../constants';

const motion = m as any;

interface ProfileSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMovie: (movie: any) => void;
}

const ProfileSidebar: React.FC<ProfileSidebarProps> = ({ isOpen, onClose, onSelectMovie }) => {
  const { user, logout, watchlist, removeFromWatchlist, triggerActionFeedback, reloadUser } = useAuth();
  const { config } = useBrand();

  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(user?.displayName || '');
  const [tempPhotoURL, setTempPhotoURL] = useState(user?.photoURL || '');
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user?.displayName) setEditedName(user.displayName);
    if (user?.photoURL) setTempPhotoURL(user.photoURL);
  }, [user, isOpen]);

  const handleSaveProfile = async () => {
    setIsSaving(true);
    try {
      // Logic for saving to mock/local state could go here
      await reloadUser();
      setIsEditing(false);
      triggerActionFeedback('profile-updated'); 
    } catch (error) {
      console.error("Failed to update profile:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setEditedName(user?.displayName || '');
    setTempPhotoURL(user?.photoURL || '');
    setIsEditing(false);
    setShowAvatarPicker(false);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[4500] bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed top-0 right-0 h-full w-80 bg-[#0a0a0f] z-[5000] shadow-2xl flex flex-col border-l border-white/5"
          >
            {/* Header with Safe Area Top */}
            <div 
              style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 24px)' }}
              className="p-8 border-b border-white/5 flex flex-col gap-6 relative z-10"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div 
                    className={`relative w-16 h-16 rounded-2xl bg-zinc-900 border border-white/10 overflow-hidden shadow-2xl transition-all duration-300 ${isEditing ? 'cursor-pointer hover:ring-2 hover:ring-[var(--primary)] active:scale-95' : ''} group flex items-center justify-center`}
                    onClick={() => isEditing && setShowAvatarPicker(true)}
                  >
                    {tempPhotoURL ? (
                      <img 
                        src={tempPhotoURL} 
                        className="w-full h-full object-cover object-center group-hover:scale-110 transition-transform" 
                        alt="Profile" 
                        referrerPolicy="no-referrer" 
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-[var(--primary)] text-white font-black text-2xl">
                        {user?.displayName ? user.displayName.charAt(0).toUpperCase() : <User size={28} />}
                      </div>
                    )}
                    
                    {isEditing && (
                      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <Pencil size={18} className="text-white" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1">
                    {isEditing ? (
                      <input 
                        autoFocus
                        type="text"
                        value={editedName}
                        onChange={(e) => setEditedName(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm font-black text-white outline-none focus:border-[var(--primary)] transition-all"
                        placeholder="Your Name"
                      />
                    ) : (
                      <h2 className="text-lg font-black uppercase tracking-tight text-white line-clamp-1">{user?.displayName || 'User Profile'}</h2>
                    )}
                    
                    <div className="flex items-center gap-3 mt-1.5">
                      {!isEditing ? (
                        <button 
                          className="flex items-center gap-1.5 text-[10px] font-black text-white/30 hover:text-white uppercase tracking-widest group/edit transition-colors"
                          onClick={() => setIsEditing(true)}
                        >
                          Edit Profile <Pencil size={10} className="group-hover/edit:translate-x-0.5 transition-transform" />
                        </button>
                      ) : (
                        <div className="flex items-center gap-3">
                          <button 
                            disabled={isSaving}
                            className="flex items-center gap-1.5 text-[10px] font-black text-green-500 hover:text-green-400 uppercase tracking-widest transition-colors disabled:opacity-50"
                            onClick={handleSaveProfile}
                          >
                            {isSaving ? 'Saving...' : <><Save size={10} /> Save</>}
                          </button>
                          <button 
                            disabled={isSaving}
                            className="flex items-center gap-1.5 text-[10px] font-black text-white/20 hover:text-white uppercase tracking-widest transition-colors disabled:opacity-50"
                            onClick={handleCancelEdit}
                          >
                            <RotateCcw size={10} /> Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                {!isEditing && (
                  <button onClick={onClose} className="p-2.5 text-white/20 hover:text-white transition-colors bg-white/5 rounded-xl border border-white/5">
                    <X size={20} />
                  </button>
                )}
              </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 relative overflow-hidden">
               <div className="absolute inset-0 overflow-y-auto custom-scrollbar p-8 space-y-10">
                  <section>
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="text-xs font-black uppercase tracking-[0.3em] text-white/40 flex items-center gap-2">
                        <Bookmark size={14} className="text-[var(--primary)]" /> My Watchlist
                      </h3>
                      <span className="text-[10px] font-black text-white/20 uppercase tracking-widest">{watchlist.length} TITLES</span>
                    </div>

                    {watchlist.length > 0 ? (
                      <div className="space-y-4">
                        {watchlist.map(movie => {
                          const posterUrl = movie.poster?.startsWith('/') 
                            ? tmdb.getImage(movie.poster, 'w185') 
                            : movie.poster;

                          return (
                            <div 
                              key={movie.id} 
                              className="group relative bg-white/5 border border-white/5 rounded-2xl p-3 flex gap-4 hover:bg-white/10 transition-all cursor-pointer"
                              onClick={() => { onSelectMovie(movie); onClose(); }}
                            >
                              <div className="w-16 aspect-[2/3] bg-zinc-900 rounded-lg overflow-hidden flex-shrink-0 relative">
                                {posterUrl ? (
                                  <img src={posterUrl} className="w-full h-full object-cover" alt={movie.title} />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center bg-zinc-800">
                                    <ImageOff size={16} className="text-white/10" />
                                  </div>
                                )}
                              </div>
                              <div className="flex-1 py-1 min-w-0">
                                <div className="flex items-center gap-3 text-[10px] font-bold text-white/30">
                                  {movie.release_date && new Date(movie.release_date) > new Date() ? (
                                    <span className="text-yellow-500 uppercase tracking-widest">Coming Soon</span>
                                  ) : (
                                    <span className="flex items-center gap-1 text-yellow-400"><Star size={10} fill="currentColor" /> {movie.rating}</span>
                                  )}
                                  <span>{movie.year}</span>
                                </div>
                              </div>
                              <button 
                                onClick={(e) => { e.stopPropagation(); removeFromWatchlist(movie.id); }}
                                className="p-2 text-white/10 hover:text-red-500 transition-colors self-center opacity-0 group-hover:opacity-100"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-10 text-center bg-white/5 rounded-3xl border border-dashed border-white/5">
                        <Bookmark size={32} className="mx-auto text-white/5 mb-4" />
                        <p className="text-[10px] font-black uppercase tracking-widest text-white/20">Your watchlist is empty</p>
                      </div>
                    )}
                  </section>

                  <section>
                    <button 
                      onClick={() => triggerActionFeedback('download-coming-soon')}
                      className="w-full bg-white/5 border border-white/5 rounded-2xl p-6 flex items-center justify-between group hover:bg-white/10 transition-all"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-[var(--primary)]/10 rounded-xl flex items-center justify-center text-[var(--primary)] group-hover:scale-110 transition-transform">
                          <DownloadCloud size={24} />
                        </div>
                        <div className="text-left">
                          <h4 className="text-sm font-black uppercase tracking-widest text-white">Downloads</h4>
                          <p className="text-[10px] font-black text-white/20 uppercase tracking-widest">Coming Soon</p>
                        </div>
                      </div>
                      <Play size={16} className="text-white/10 group-hover:text-white" />
                    </button>
                  </section>
               </div>

               <AnimatePresence>
                  {showAvatarPicker && (
                    <motion.div
                      initial={{ x: '100%' }}
                      animate={{ x: 0 }}
                      exit={{ x: '100%' }}
                      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                      className="absolute inset-0 bg-[#0a0a0f] z-50 flex flex-col"
                    >
                      <div className="p-8 border-b border-white/5 flex items-center gap-4">
                        <button 
                          onClick={() => setShowAvatarPicker(false)}
                          className="p-2 hover:bg-white/5 rounded-full transition-colors"
                        >
                          <ChevronLeft size={24} className="text-white/40 hover:text-white" />
                        </button>
                        <h3 className="text-lg font-black uppercase tracking-tight text-white">Identity Core</h3>
                      </div>

                      <div className="flex-1 overflow-y-auto custom-scrollbar p-8">
                        <div className="grid grid-cols-3 gap-6">
                           {PREDEFINED_AVATARS.map((url, index) => (
                             <motion.div 
                                key={index}
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                onClick={() => {
                                  setTempPhotoURL(url);
                                  setShowAvatarPicker(false);
                                }}
                                className={`relative aspect-square rounded-2xl overflow-hidden border-2 cursor-pointer transition-all flex items-center justify-center bg-zinc-900 ${tempPhotoURL === url ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/20' : 'border-white/5 hover:border-white/20'}`}
                             >
                                <img 
                                  loading="lazy"
                                  src={url} 
                                  className="w-full h-full object-cover object-center" 
                                  alt={`Avatar ${index}`} 
                                  referrerPolicy="no-referrer"
                                />
                                {tempPhotoURL === url && (
                                  <div className="absolute inset-0 bg-[var(--primary)]/20 flex items-center justify-center backdrop-blur-[1px]">
                                     <div className="w-8 h-8 bg-white text-black rounded-full flex items-center justify-center shadow-2xl">
                                        <Check size={18} strokeWidth={4} />
                                     </div>
                                  </div>
                                )}
                             </motion.div>
                           ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
               </AnimatePresence>
            </div>

            {/* Footer with Safe Area Bottom */}
            <div 
              style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 32px)' }}
              className="p-8 border-t border-white/5"
            >
              <button 
                onClick={() => { logout(); onClose(); }}
                className="w-full flex items-center justify-center gap-3 py-4 text-red-500 hover:bg-red-500/10 transition-all rounded-2xl font-black text-xs uppercase tracking-[0.2em] border border-red-500/20"
              >
                <LogOut size={18} /> Sign Out Account
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default ProfileSidebar;
