
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Plus, X, Check, Pencil } from 'lucide-react';
import { useAuth } from '../components/AuthContext';
import { PREDEFINED_AVATARS } from '../constants';

interface ProfilesViewProps {
  onBack: () => void;
}

type ViewMode = 'edit' | 'choose-avatar';

const ProfilesView: React.FC<ProfilesViewProps> = ({ onBack }) => {
  const { user, updateUserProfile, logout } = useAuth();
  
  const [mode, setMode] = useState<ViewMode>('edit');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editPhotoURL, setEditPhotoURL] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setEditDisplayName(user.displayName || '');
      setEditPhotoURL(user.photoURL || '');
    }
  }, [user]);

  const handleSaveProfile = async () => {
    if (!user) return;
    setIsSaving(true);
    try {
      await updateUserProfile(editDisplayName, editPhotoURL);
      onBack();
    } catch (error) {
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className="fixed inset-0 z-[5000] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <AnimatePresence mode="wait">
        {mode === 'edit' && (
          <motion.div
            key="edit"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-[460px] bg-[#171719] rounded-2xl shadow-2xl relative flex flex-col overflow-hidden border border-white/5"
          >
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#6b47ff] via-[#8c52ff] to-[#a380ff]" />
            <div className="p-6 relative flex justify-center items-center mt-2">
              <h2 className="text-[22px] font-bold text-white">Edit Profile</h2>
              <button onClick={onBack} className="absolute right-6 text-gray-400 hover:text-white transition-colors">
                <X size={20} />
              </button>
            </div>

            <div className="flex flex-col items-center px-10 pb-10 pt-2 gap-8">
              <div 
                className="w-24 h-24 rounded-full overflow-hidden cursor-pointer relative group bg-zinc-800"
                onClick={() => setMode('choose-avatar')}
              >
                <img src={editPhotoURL || PREDEFINED_AVATARS[0]} alt="Avatar" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Pencil size={24} className="text-white backdrop-blur-sm" />
                </div>
              </div>

              <div className="w-full flex flex-col gap-2">
                <label className="text-[13px] font-bold text-gray-400">Profile Name</label>
                <input
                  type="text"
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  className="w-full bg-[#202022] border border-white/5 text-white px-4 py-3.5 rounded-xl outline-none focus:ring-1 focus:ring-[#8c52ff]/50 transition-all font-semibold"
                  placeholder="Enter name"
                />
              </div>

              <div className="w-full flex gap-2 flex-col mt-2">
                <button
                  onClick={handleSaveProfile}
                  disabled={isSaving || !editDisplayName}
                  className="w-full bg-[#8c52ff] hover:bg-[#7a39ff] text-white font-bold py-4 rounded-xl transition-colors active:scale-[0.98] disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : 'Save Profile'}
                </button>
  
                <button
                  onClick={() => logout()}
                  className="w-full bg-red-500/10 hover:bg-red-500/20 text-red-500 font-bold py-4 rounded-xl transition-colors active:scale-[0.98] border border-red-500/10 mt-2"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {mode === 'choose-avatar' && (
          <motion.div
            key="choose-avatar"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-[540px] bg-[#171719] rounded-2xl shadow-2xl relative flex flex-col overflow-hidden border border-white/5"
          >
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#6b47ff] via-[#8c52ff] to-[#a380ff]" />
            <div className="p-6 relative flex items-center mt-2">
              <h2 className="text-[22px] font-bold text-white px-2">Choose a profile picture</h2>
              <button onClick={() => setMode('edit')} className="absolute right-6 text-gray-400 hover:text-white transition-colors">
                <X size={20} />
              </button>
            </div>

            <div className="px-8 pb-4 h-[340px] overflow-y-auto no-scrollbar pt-2">
              <div className="grid grid-cols-6 gap-5">
                {PREDEFINED_AVATARS.map((url) => (
                  <button
                    key={url}
                    onClick={() => setEditPhotoURL(url)}
                    className={`relative w-[60px] h-[60px] rounded-full overflow-hidden transition-transform hover:scale-105 outline outline-2 outline-offset-4 mx-auto ${
                      editPhotoURL === url ? 'outline-white' : 'outline-transparent'
                    }`}
                  >
                    <img src={url} alt="Avatar" className="w-full h-full object-cover" />
                    {editPhotoURL === url && (
                      <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                        <Check size={28} className="text-white drop-shadow-md stroke-[3px]" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
            
            <div className="p-8 pt-6 mt-2 border-t border-white/5">
              <button
                onClick={() => setMode('edit')}
                className="w-full bg-[#8c52ff] hover:bg-[#7a39ff] text-white font-bold py-4 rounded-xl transition-colors active:scale-[0.98]"
              >
                Save as profile picture
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <style dangerouslySetInnerHTML={{ __html: `
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      ` }} />
    </div>
  );
};

export default ProfilesView;
