import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Loader2, Check } from 'lucide-react';
import { useAuth } from './AuthContext';
import { useBrand } from './BrandContext';
import { PREDEFINED_AVATARS } from '../constants';

const DEFAULT_AVATAR = "https://m.media-amazon.com/images/G/02/CerberusPrimeVideo-FN38FSBD/adult-4.png";

export const ProfileSetupModal: React.FC = () => {
  const { user, updateUserProfile } = useAuth();
  const { config } = useBrand();
  
  const [isOpen, setIsOpen] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user && (!user.displayName || !user.photoURL)) {
      setIsOpen(true);
      setDisplayName(user.displayName || '');
      setPhotoURL(user.photoURL || '');
    } else {
      setIsOpen(false);
    }
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await updateUserProfile(displayName, photoURL);
      setIsOpen(false);
    } catch (error) {
      console.error("Failed to update profile", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSkip = async () => {
    setLoading(true);
    try {
      await updateUserProfile('User', DEFAULT_AVATAR);
      setIsOpen(false);
    } catch (error) {
      console.error("Failed to skip profile setup", error);
      setIsOpen(false);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[6000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-[#141414] border border-white/10 rounded-3xl p-6 md:p-8 max-w-2xl w-full relative overflow-hidden flex flex-col max-h-[90vh]"
        >
          <div 
            className="absolute top-0 left-0 w-full h-1" 
            style={{ background: `linear-gradient(to right, ${config.primary}, ${config.accent || 'transparent'})` }}
          />
          <div 
            className="absolute top-0 right-0 w-64 h-64 blur-[100px] rounded-full pointer-events-none" 
            style={{ backgroundColor: config.primary, opacity: 0.1 }}
          />

          <div className="mb-8 text-center">
            <h2 className="text-3xl font-bold text-white mb-2 tracking-tight">Complete your profile</h2>
            <p className="text-white/50">Let us know how we should call you and pick an avatar.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6 flex flex-col items-center">
            <div className="w-full max-w-sm">
              <label className="text-xs text-white/50 font-medium mb-1 block text-left">Display Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Choose a name..."
                required
                className="w-full bg-white/5 border border-white/10 rounded-xl py-3.5 px-4 text-white placeholder-white/30 focus:outline-none focus:border-white/30 focus:bg-white/10 transition-all font-medium"
              />
            </div>

            <div className="w-full">
              <label className="text-xs text-white/50 font-medium mb-3 block text-left">Choose an Avatar</label>
              <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-7 gap-4 max-h-[300px] overflow-y-auto px-4 -mx-4 custom-scrollbar scroll-indicator-y py-4">
                {PREDEFINED_AVATARS.map((url) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setPhotoURL(url)}
                    className={`relative aspect-square rounded-full overflow-hidden border-2 transition-all group ${
                      photoURL === url 
                        ? 'scale-105 shadow-xl z-10' 
                        : 'border-transparent hover:border-white/30 hover:scale-[1.02] opacity-70 hover:opacity-100'
                    }`}
                    style={photoURL === url ? { borderColor: config.primary, opacity: 1 } : {}}
                  >
                    <img loading="lazy" src={url} alt="Avatar option" className="w-full h-full object-cover" />
                    {photoURL === url && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <Check className="text-white w-6 h-6" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex flex-col gap-3 w-full max-w-sm">
              <button
                type="submit"
                disabled={loading || !displayName || !photoURL}
                className="w-full text-white font-bold text-lg py-3.5 rounded-xl hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                style={{ backgroundColor: config.primary }}
              >
                {loading ? <Loader2 className="w-6 h-6 animate-spin text-white" /> : 'Save Profile'}
              </button>
              
              <button 
                type="button" 
                onClick={handleSkip}
                className="w-full text-white/60 hover:text-white font-medium py-2 rounded-xl transition-colors"
                disabled={loading}
              >
                Skip for now
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
