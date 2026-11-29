import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Pencil, Check, Loader2 } from 'lucide-react';
import { useAuth } from './AuthContext';
import { PREDEFINED_AVATARS } from '../constants';

const DEFAULT_AVATAR = 'https://m.media-amazon.com/images/G/02/CerberusPrimeVideo-FN38FSBD/adult-4.png';

export const ProfileModal: React.FC = () => {
  const { user, profileModalOpen, setProfileModalOpen, updateUserProfile } = useAuth();

  const [view, setView] = useState<'main' | 'avatars'>('main');
  const [displayName, setDisplayName] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [tempPhotoURL, setTempPhotoURL] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user && profileModalOpen) {
      setDisplayName(user.displayName || '');
      setPhotoURL(user.photoURL || DEFAULT_AVATAR);
      setTempPhotoURL(user.photoURL || DEFAULT_AVATAR);
      setView('main');
    }
  }, [user, profileModalOpen]);

  if (!profileModalOpen || !user) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateUserProfile(displayName, photoURL);
      setProfileModalOpen(false);
    } catch (error) {
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  const handleOpenAvatars = () => {
    setTempPhotoURL(photoURL);
    setView('avatars');
  };

  const handleSelectAvatar = (url: string) => setTempPhotoURL(url);

  const handleSaveAvatar = () => {
    setPhotoURL(tempPhotoURL);
    setView('main');
  };

  return (
    <AnimatePresence>
      <div className="profile-overlay" onClick={() => setProfileModalOpen(false)}>
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="profile-modal liquid-glass-card"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="profile-modal-header">
            <div>
              <span className="eyebrow-label">Flixora account</span>
              <h2>{view === 'main' ? 'Edit profile' : 'Choose an avatar'}</h2>
            </div>
            <button type="button" onClick={() => setProfileModalOpen(false)} aria-label="Close profile editor">
              <X size={18} />
            </button>
          </div>

          {view === 'main' ? (
            <div className="profile-main">
              <button type="button" onClick={handleOpenAvatars} className="profile-avatar-large" aria-label="Change profile picture">
                <img src={photoURL || DEFAULT_AVATAR} alt="Profile" />
                <span className="profile-avatar-edit"><Pencil size={15} /></span>
              </button>

              <label className="profile-field-label" htmlFor="profile-name">Profile name</label>
              <input
                id="profile-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Enter your name"
                className="profile-input"
              />

              <button
                type="button"
                onClick={handleSave}
                disabled={saving || !displayName.trim()}
                className="profile-save-button"
              >
                {saving ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
                {saving ? 'Saving…' : 'Save profile'}
              </button>
            </div>
          ) : (
            <div className="profile-avatars-view">
              <div className="profile-avatar-grid custom-scrollbar">
                {PREDEFINED_AVATARS.map((url, i) => {
                  const selected = tempPhotoURL === url;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleSelectAvatar(url)}
                      className={`profile-avatar-option ${selected ? 'is-selected' : ''}`}
                      aria-label={`Use avatar ${i + 1}`}
                    >
                      <img loading="lazy" src={url} alt="" />
                      {selected && <span><Check size={16} /></span>}
                    </button>
                  );
                })}
              </div>
              <div className="profile-avatar-actions">
                <button type="button" onClick={() => setView('main')} className="profile-secondary-button">
                  Back
                </button>
                <button type="button" onClick={handleSaveAvatar} className="profile-save-button">
                  <Check size={18} /> Use this avatar
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
