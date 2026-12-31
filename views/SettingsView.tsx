import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings as SettingsIcon, Eye, Copy, Download, LogOut, Trash2, HelpCircle, Megaphone, ChevronDown, Check, Lock, User, Camera, PenSquare, AlertTriangle, Play, Subtitles, Layers3, RotateCcw, GripVertical, EyeOff, Bell, Sparkles, SlidersHorizontal } from 'lucide-react';
import { HOME_SECTION_LABELS, useBrand } from '../components/BrandContext';
import { useAuth } from '../components/AuthContext';
import { useDevice } from '../hooks/useDevice';
import { FluidThemeType } from '../types';
import FlixoraSignature from '../components/FlixoraSignature';
import { PREDEFINED_AVATARS, THEME_COLORS } from '../constants';

const THEMES: FluidThemeType[] = ['Default', 'Blue', 'Teal', 'Green', 'Mocha', 'Forest', 'Red', 'Pink', 'Grape', 'Gray', 'Spark', 'Noir'];

const SettingsView: React.FC = () => {
  const { fluidTheme, setFluidTheme, episodeViewStyle, setEpisodeViewStyle, detailViewType, setDetailViewType, useImageLogos, setUseImageLogos, experimentalEffects, setExperimentalEffects, cardDensity, setCardDensity, cornerStyle, setCornerStyle, autoSkipIntro, setAutoSkipIntro, reducedMotion, setReducedMotion, glassIntensity, setGlassIntensity, glassSheen, setGlassSheen, showCardMeta, setShowCardMeta, bgQuality, setBgQuality, preferredQuality, setPreferredQuality, seekSeconds, setSeekSeconds, autoNextEpisode, setAutoNextEpisode, disableAdvertisements, setDisableAdvertisements, prioritizeLastServer, setPrioritizeLastServer, hideWatchedContent, setHideWatchedContent, spoilerMode, setSpoilerMode, seasonalTheme, setSeasonalTheme, newEpisodeNotifications, setNewEpisodeNotifications, liquidGlassEnabled, setLiquidGlassEnabled, subtitlesEnabled, setSubtitlesEnabled, subtitleLanguage, setSubtitleLanguage, febboxToken, setFebboxToken, homeSections, moveHomeSection, toggleHomeSection, resetSettings } = useBrand();
  const { user, updateUserProfile, logout, setAuthModalOpen, clearWatchHistory } = useAuth();
  const { isMobile, isTV } = useDevice();

  const [displayName, setDisplayName] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName || '');
      setPhotoURL(user.photoURL || '');
    }
  }, [user]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setIsUpdatingProfile(true);
    try {
      await updateUserProfile(displayName, photoURL);
      setIsEditingProfile(false);
    } catch (error) {
      console.error(error);
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const [isThemeOpen, setIsThemeOpen] = useState(false);
  const themeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (themeRef.current && !themeRef.current.contains(event.target as Node)) {
        setIsThemeOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const renderToggle = (checked: boolean, onChange: (c: boolean) => void) => (
    <button 
      onClick={() => onChange(!checked)}
      className={`w-11 h-6 rounded-full flex items-center transition-colors px-0.5 ${checked ? 'bg-white' : 'bg-white/20'}`}
      style={checked ? { backgroundColor: 'var(--fluid-theme, #8B5CF6)' } : {}}
    >
      <div className={`w-5 h-5 rounded-full bg-white transition-transform ${checked ? 'translate-x-5' : 'translate-x-0'} shadow-md`} />
    </button>
  );

  const renderPillOptions = (options: string[], selected: string, onChange: (v: any) => void) => (
    <div className="flex items-center bg-white/10 rounded-full p-1 border border-white/5">
      {options.map((opt) => (
        <button
          key={opt}
          onClick={() => onChange(opt)}
          className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
            selected === opt 
              ? 'shadow-sm font-bold' 
              : 'text-white/60 hover:text-white hover:bg-white/5'
          }`}
          style={selected === opt ? { backgroundColor: 'var(--fluid-theme-btn-bg, #F5C86B)', color: 'var(--fluid-theme-btn-text, #09090B)' } : {}}
        >
          {opt}
        </button>
      ))}
    </div>
  );

    const renderSelect = <T extends string | number>(
    value: T,
    options: Array<{ value: T; label: string }>,
    onChange: (value: T) => void,
  ) => (
    <select
      value={value}
      onChange={(e) => {
        const match = options.find((o) => String(o.value) === e.target.value);
        if (match) onChange(match.value);
      }}
      className="bg-white/10 border border-white/15 rounded-full px-4 py-2 text-sm text-white focus:outline-none focus:border-white/40"
    >
      {options.map((o) => (
        <option key={String(o.value)} value={String(o.value)} className="bg-[#141418] text-white">
          {o.label}
        </option>
      ))}
    </select>
  );

  const isAppearanceLocked = (isMobile || isTV) && !experimentalEffects;

  return (
    <div className="settings-view max-w-4xl mx-auto px-4 md:px-8 pt-32 pb-24">
      <div className="flex items-center gap-3 mb-2">
        <SettingsIcon className="w-8 h-8 text-white/80" />
        <h1 className="text-4xl font-bold tracking-tight text-white">Settings</h1>
      </div>
      <p className="text-white/60 mb-6 text-lg">Customize playback, subtitles, and appearance to match your room.</p>

      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 mb-8">
        {[
          { id: 'settings-appearance', label: 'Appearance', icon: Sparkles },
          { id: 'settings-playback', label: 'Playback', icon: Play },
          { id: 'settings-home', label: 'Home Layout', icon: Layers3 },
          { id: 'settings-subtitles', label: 'Subtitles', icon: Subtitles },
          { id: 'settings-integrations', label: 'Integrations', icon: SlidersHorizontal },
          { id: 'settings-reset', label: 'Reset', icon: RotateCcw },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="flex items-center gap-2 px-4 py-2 rounded-full liquid-glass-pill text-sm font-semibold text-white/75 hover:text-white hover:scale-[1.03] transition-all whitespace-nowrap"
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-8">
        {user ? (
          <section className="bg-black/40 backdrop-blur-3xl border border-white/5 rounded-3xl p-6 md:p-8">
            <div className="mb-6">
              <h2 className="text-xl font-semibold mb-1 text-white">Account Profile</h2>
              <p className="text-white/60 text-sm">Personalize your Flixora experience.</p>
            </div>

            <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
              <div 
                className="relative group shrink-0 cursor-pointer"
                onClick={() => setIsEditingProfile(true)}
              >
                <div className="w-24 h-24 rounded-full overflow-hidden bg-white/10 flex items-center justify-center border-2 border-transparent transition-all duration-300" style={{ borderColor: 'var(--fluid-theme, #8B5CF6)' }}>
                  {(isEditingProfile ? photoURL : user.photoURL) ? (
                    <img src={isEditingProfile ? photoURL : user.photoURL} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <User size={40} className="text-white/50" />
                  )}
                </div>
                {!isEditingProfile && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                    <PenSquare className="text-white w-6 h-6" />
                  </div>
                )}
              </div>

              <div className="flex-1 w-full">
                {isEditingProfile ? (
                  <form onSubmit={handleUpdateProfile} className="space-y-4 w-full max-w-lg">
                    <div>
                      <label className="text-xs text-white/50 font-medium mb-1 block">Display Name</label>
                      <input 
                        type="text" 
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Choose a name..."
                        className="w-full bg-white/5 border border-white/10 rounded-lg py-2 px-3 text-white placeholder-white/30 focus:outline-none focus:border-white/30 transition-colors"
                      />
                    </div>
                    <div className="w-full">
                      <label className="text-xs text-white/50 font-medium mb-3 block text-left">Choose an Avatar</label>
                      <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-7 gap-3 max-h-[300px] overflow-y-auto px-1 custom-scrollbar scroll-indicator-y pb-4">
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
                            style={photoURL === url ? { borderColor: 'var(--fluid-theme, #8B5CF6)', opacity: 1 } : {}}
                          >
                            <img loading="lazy" src={url} alt="Avatar option" className="w-full h-full object-cover" />
                            {photoURL === url && (
                              <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                                <Check className="text-white w-5 h-5" />
                              </div>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <button 
                        type="submit" 
                        disabled={isUpdatingProfile}
                        className="px-4 py-2 rounded-lg text-sm font-bold transition-opacity hover:opacity-90 disabled:opacity-50"
                        style={{ backgroundColor: 'var(--fluid-theme-btn-bg, #F5C86B)', color: 'var(--fluid-theme-btn-text, #09090B)' }}
                      >
                        {isUpdatingProfile ? 'Saving...' : 'Save Profile'}
                      </button>
                      <button 
                        type="button" 
                        onClick={() => {
                          setIsEditingProfile(false);
                          setDisplayName(user.displayName || '');
                          setPhotoURL(user.photoURL || '');
                        }}
                        className="px-4 py-2 rounded-lg text-sm font-medium bg-white/10 text-white hover:bg-white/20 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <div>
                    <h3 className="text-2xl font-bold text-white tracking-tight">{user.displayName || 'Guest User'}</h3>
                    <p className="text-white/60 mb-4">{user.email}</p>
                    <div className="flex gap-3">
                      <button 
                        onClick={() => setIsEditingProfile(true)}
                        className="px-4 py-2 rounded-lg text-sm font-medium bg-white/10 text-white hover:bg-white/20 transition-colors"
                      >
                        Edit Profile
                      </button>
                      <button 
                        onClick={() => logout()}
                        className="px-4 py-2 flex items-center justify-center gap-2 rounded-lg text-sm font-medium bg-white/5 text-white/80 hover:bg-white/10 hover:text-white transition-colors border border-white/5"
                      >
                        <LogOut size={16} />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        ) : (
          <section className="bg-black/40 backdrop-blur-3xl border border-white/5 rounded-3xl p-6 md:p-8">
            <div className="mb-6">
              <h2 className="text-xl font-semibold mb-1 text-white">Account Profile</h2>
              <p className="text-white/60 text-sm">Personalize your Flixora experience.</p>
            </div>
            <div className="flex flex-col items-center justify-center py-8">
              <p className="text-white/60 mb-6 text-center max-w-md">Sign in to save your settings, continue watching across devices, and manage your custom profile.</p>
              <button 
                onClick={() => setAuthModalOpen(true)}
                className="px-8 py-3 rounded-xl font-bold transition-all shadow-lg hover:shadow-xl active:scale-95"
                style={{ backgroundColor: 'var(--fluid-theme-btn-bg, #F5C86B)', color: 'var(--fluid-theme-btn-text, #09090B)' }}
              >
                Sign In
              </button>
            </div>
          </section>
        )}

        {/* Appearance Section */}
        <section id="settings-appearance" className="bg-black/40 backdrop-blur-3xl border border-white/5 rounded-3xl p-6 md:p-8">
            {(isMobile || isTV) && (
              <div className="mb-8 p-4 bg-white/5 rounded-2xl border border-white/5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                  <div>
                    <p className="font-medium text-white flex items-center gap-2">
                       Enable Customization & Effects
                      <span className="text-[10px] bg-amber-500/20 text-amber-500 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">Performance</span>
                    </p>
                    <p className="text-sm text-white/50">Enable dynamic backgrounds and custom themes on this device.</p>
                  </div>
                  {renderToggle(experimentalEffects, setExperimentalEffects)}
                </div>
                
                <AnimatePresence>
                  {experimentalEffects && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 flex gap-3">
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <p className="text-xs text-amber-200/80 leading-relaxed">
                          <strong className="text-amber-500">Warning:</strong> Enabling these effects can severely decrease performance. Use only on decent devices.
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

          <div className="mb-6">
            <h2 className="text-xl font-semibold mb-1 text-white">Appearance</h2>
            <p className="text-white/60 text-sm">Change the look of the site to suit your needs.</p>
          </div>

            <div className="relative space-y-6">
              {isAppearanceLocked && (
                <div className="absolute -inset-4 z-10 flex items-center justify-center bg-black/60 backdrop-blur-[2px] rounded-3xl border border-white/5 shadow-2xl">
                   <div className="flex flex-col items-center gap-3 text-center px-6">
                     <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-1">
                        <Lock size={24} className="text-amber-500" />
                     </div>
                     <div className="flex flex-col items-center gap-1">
                       <span className="text-[10px] sm:text-xs font-black text-amber-500 uppercase tracking-[0.15em]">Settings Locked</span>
                       <span className="text-xs text-white/70 max-w-[200px] leading-relaxed">Enable customization above to access these settings</span>
                     </div>
                   </div>
                </div>
              )}

              <div className={isAppearanceLocked ? 'opacity-20 pointer-events-none select-none blur-[1px]' : ''}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/5">
                  <div>
                    <p className="font-medium text-white">Theme</p>
                    <p className="text-sm text-white/50">Pick a color palette for the entire interface.</p>
                  </div>
                  <div className="relative" ref={themeRef}>
                    <button 
                      onClick={() => setIsThemeOpen(!isThemeOpen)}
                      className="flex items-center gap-2 bg-white/10 hover:bg-white/15 transition-colors border border-white/5 rounded-full px-4 py-2 text-white min-w-[140px]"
                    >
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: 'var(--fluid-theme, #8B5CF6)' }} />
                      <span className="font-medium text-sm flex-1 text-left">{fluidTheme}</span>
                      <ChevronDown size={14} className={`opacity-50 transition-transform duration-300 ${isThemeOpen ? 'rotate-180' : ''}`} />
                    </button>
                    
                    <AnimatePresence>
                      {isThemeOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 10, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 10, scale: 0.95 }}
                          className="absolute top-full right-0 mt-2 w-48 bg-[#1A1A1A] border border-white/10 rounded-2xl shadow-2xl py-2 z-[200] noise-overlay overflow-hidden"
                        >
                          <div className="max-h-60 overflow-y-auto custom-scrollbar scroll-indicator-y">
                            {THEMES.map(theme => (
                              <button
                                key={theme}
                                onClick={() => {
                                  setFluidTheme(theme);
                                  setIsThemeOpen(false);
                                }}
                                className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-white/10 transition-colors ${fluidTheme === theme ? 'text-white font-bold bg-white/5' : 'text-white/60'}`}
                              >
                                <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: THEME_COLORS[theme] }} />
                                <span className="flex-1 text-left">{theme}</span>
                                {fluidTheme === theme && <Check size={14} />}
                              </button>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/5">
                  <div>
                    <p className="font-medium text-white">Episode View Style</p>
                    <p className="text-sm text-white/50">Choose how episodes appear on series pages.</p>
                  </div>
                  {renderPillOptions(['Carousel', 'List'], episodeViewStyle, setEpisodeViewStyle)}
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/5">
                  <div>
                    <p className="font-medium text-white">Detail View Type</p>
                    <p className="text-sm text-white/50">Pick between a full page or a compact modal.</p>
                  </div>
                  {renderPillOptions(['Page', 'Modal'], detailViewType, setDetailViewType)}
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/5">
                  <div>
                    <p className="font-medium text-white">Card Density</p>
                    <p className="text-sm text-white/50">Adjust poster size and how many titles fit per row.</p>
                  </div>
                  {renderPillOptions(['Compact', 'Standard', 'Cinematic'], cardDensity, setCardDensity)}
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/5">
                  <div>
                    <p className="font-medium text-white">Corner Style</p>
                    <p className="text-sm text-white/50">Choose sharp editorial edges or softer rounded cards.</p>
                  </div>
                  {renderPillOptions(['Sharp', 'Rounded', 'Pill'], cornerStyle, setCornerStyle)}
                </div>

                <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/5">
                  <div>
                    <p className="font-medium text-white">Use Image Logos</p>
                    <p className="text-sm text-white/50">Display movie and series titles as image logos.</p>
                  </div>
                  {renderToggle(useImageLogos, setUseImageLogos)}
                </div>

                {!isAppearanceLocked && (
                  <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/5">
                    <div>
                      <p className="font-medium text-white">Advanced 3D Background</p>
                      <p className="text-sm text-white/50">Opt in to the animated WebGL aurora. Keep it off for a lighter, faster interface.</p>
                    </div>
                    {renderToggle(experimentalEffects, setExperimentalEffects)}
                  </div>
                )}

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/5">
                  <div>
                    <p className="font-medium text-white">Glass Blur Intensity</p>
                    <p className="text-sm text-white/50">Control how frosted the floating liquid-glass panels look.</p>
                  </div>
                  {renderPillOptions(['Subtle', 'Standard', 'Frosted'], glassIntensity, setGlassIntensity)}
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/5">
                  <div>
                    <p className="font-medium text-white">3D Background Quality</p>
                    <p className="text-sm text-white/50">Used only when the Advanced 3D Background is enabled.</p>
                  </div>
                  {renderPillOptions(['Performance', 'Balanced', 'High'], bgQuality, setBgQuality)}
                </div>

                <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/5">
                  <div>
                    <p className="font-medium text-white">Liquid Hover Sheen</p>
                    <p className="text-sm text-white/50">Sweep a soft light reflection across cards on hover.</p>
                  </div>
                  {renderToggle(glassSheen, setGlassSheen)}
                </div>

                <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/5">
                  <div>
                    <p className="font-medium text-white">Show Card Info Dock</p>
                    <p className="text-sm text-white/50">Display title, year, and rating inside the card footer.</p>
                  </div>
                  {renderToggle(showCardMeta, setShowCardMeta)}
                </div>

                <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/5">
                  <div>
                    <p className="font-medium text-white">Reduced Motion</p>
                    <p className="text-sm text-white/50">Minimize hover scaling and reveal animations.</p>
                  </div>
                  {renderToggle(reducedMotion, setReducedMotion)}
                </div>

                <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/5">
                  <div>
                    <p className="font-medium text-white">Hide Watched Content</p>
                    <p className="text-sm text-white/50">Dim titles you have already finished in browse rows.</p>
                  </div>
                  {renderToggle(hideWatchedContent, setHideWatchedContent)}
                </div>

                <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/5">
                  <div>
                    <p className="font-medium text-white">Spoiler Mode</p>
                    <p className="text-sm text-white/50">Blur episode thumbnails and plot details until you reveal them.</p>
                  </div>
                  {renderToggle(spoilerMode, setSpoilerMode)}
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/5">
                  <div>
                    <p className="font-medium text-white">Seasonal Theme</p>
                    <p className="text-sm text-white/50">Subtle seasonal touches across the interface, never in the player.</p>
                  </div>
                  {renderSelect<typeof seasonalTheme>(seasonalTheme, [
                    { value: 'Auto', label: 'Auto' },
                    { value: 'Off', label: 'Off' },
                    { value: 'NewYear2027', label: 'New Year 2027' },
                    { value: 'Halloween', label: 'Halloween' },
                  ], setSeasonalTheme)}
                </div>

                <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/5">
                  <div>
                    <p className="font-medium text-white">New Episode Notifications</p>
                    <p className="text-sm text-white/50">Show a bell indicator when watchlist shows have new episodes.</p>
                  </div>
                  {renderToggle(newEpisodeNotifications, setNewEpisodeNotifications)}
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-medium text-white">Liquid Glass Effect</p>
                    <p className="text-sm text-white/50">Keep frosted translucent surfaces where supported.</p>
                  </div>
                  {renderToggle(liquidGlassEnabled, setLiquidGlassEnabled)}
                </div>
              </div>
            </div>

        </section>

        {/* Playback Section */}
        <section id="settings-playback" className="bg-black/40 backdrop-blur-3xl border border-white/5 rounded-3xl p-6 md:p-8">
          <div className="mb-6 flex items-center gap-3">
            <Play className="w-5 h-5" style={{ color: 'var(--fluid-theme, #8B5CF6)' }} />
            <div>
              <h2 className="text-xl font-semibold mb-1 text-white">Playback</h2>
              <p className="text-white/60 text-sm">Defaults that follow you into the player.</p>
            </div>
          </div>
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/5">
              <div>
                <p className="font-medium text-white">Preferred Quality</p>
                <p className="text-sm text-white/50">Default video quality when available.</p>
              </div>
              {renderSelect<typeof preferredQuality>(preferredQuality, [
                { value: 'Auto', label: 'Auto' },
                { value: '2160p', label: '2160p' },
                { value: '1080p', label: '1080p' },
                { value: '720p', label: '720p' },
                { value: '480p', label: '480p' },
              ], setPreferredQuality)}
            </div>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/5">
              <div>
                <p className="font-medium text-white">Seek Time</p>
                <p className="text-sm text-white/50">Seconds to skip forwards or backwards.</p>
              </div>
              {renderSelect<typeof seekSeconds>(seekSeconds, [
                { value: 5, label: '5 seconds' },
                { value: 10, label: '10 seconds' },
                { value: 15, label: '15 seconds' },
                { value: 30, label: '30 seconds' },
              ], setSeekSeconds)}
            </div>
            <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/5">
              <div>
                <p className="font-medium text-white">Auto Next Episode</p>
                <p className="text-sm text-white/50">Automatically play the next episode when one ends.</p>
              </div>
              {renderToggle(autoNextEpisode, setAutoNextEpisode)}
            </div>
            <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/5">
              <div>
                <p className="font-medium text-white">Disable Advertisements</p>
                <p className="text-sm text-white/50">Hide promotional interstitials where the source supports it.</p>
              </div>
              {renderToggle(disableAdvertisements, setDisableAdvertisements)}
            </div>
            <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/5">
              <div>
                <p className="font-medium text-white">Skip Intro Automatically</p>
                <p className="text-sm text-white/50">Automatically skip detected intro sequences.</p>
              </div>
              {renderToggle(autoSkipIntro, setAutoSkipIntro)}
            </div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-medium text-white">Prioritize Last Server</p>
                <p className="text-sm text-white/50">Use the server that worked for the previous episode.</p>
              </div>
              {renderToggle(prioritizeLastServer, setPrioritizeLastServer)}
            </div>
          </div>
        </section>

        {/* Home Layout Section */}
        <section id="settings-home" className="bg-black/40 backdrop-blur-3xl border border-white/5 rounded-3xl p-6 md:p-8">
          <div className="mb-6 flex items-center gap-3">
            <Layers3 className="w-5 h-5" style={{ color: 'var(--fluid-theme, #8B5CF6)' }} />
            <div>
              <h2 className="text-xl font-semibold mb-1 text-white">Home Layout</h2>
              <p className="text-white/60 text-sm">Reorder and show or hide sections on your home page.</p>
            </div>
          </div>
          <div className="space-y-2">
            {homeSections.map((section, index) => (
              <div key={section.id} className="flex items-center gap-3 rounded-2xl bg-white/[0.04] border border-white/5 px-3 py-2.5">
                <GripVertical size={16} className="text-white/25 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium truncate ${section.enabled ? 'text-white' : 'text-white/35 line-through'}`}>
                    {HOME_SECTION_LABELS[section.id]}
                  </p>
                  <p className="text-[11px] text-white/35">Position {index + 1}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => moveHomeSection(section.id, -1)}
                    disabled={index === 0}
                    className="w-8 h-8 rounded-full text-white/60 hover:text-white hover:bg-white/10 disabled:opacity-20 transition-colors"
                    aria-label={`Move ${section.id} up`}
                  >
                    ↑
                  </button>
                  <button
                    onClick={() => moveHomeSection(section.id, 1)}
                    disabled={index === homeSections.length - 1}
                    className="w-8 h-8 rounded-full text-white/60 hover:text-white hover:bg-white/10 disabled:opacity-20 transition-colors"
                    aria-label={`Move ${section.id} down`}
                  >
                    ↓
                  </button>
                  {renderToggle(section.enabled, () => toggleHomeSection(section.id))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Subtitles Section */}
        <section id="settings-subtitles" className="bg-black/40 backdrop-blur-3xl border border-white/5 rounded-3xl p-6 md:p-8">
          <div className="mb-6 flex items-center gap-3">
            <Subtitles className="w-5 h-5" style={{ color: 'var(--fluid-theme, #8B5CF6)' }} />
            <div>
              <h2 className="text-xl font-semibold mb-1 text-white">Subtitles</h2>
              <p className="text-white/60 text-sm">Default subtitle behavior for every title.</p>
            </div>
          </div>
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/5">
              <div>
                <p className="font-medium text-white">Enable Subtitles</p>
                <p className="text-sm text-white/50">Show subtitles by default when available.</p>
              </div>
              {renderToggle(subtitlesEnabled, setSubtitlesEnabled)}
            </div>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="font-medium text-white">Preferred Language</p>
                <p className="text-sm text-white/50">Default subtitle language.</p>
              </div>
              {renderSelect<typeof subtitleLanguage>(subtitleLanguage, [
                { value: 'English', label: 'English' },
                { value: 'Spanish', label: 'Spanish' },
                { value: 'French', label: 'French' },
                { value: 'German', label: 'German' },
                { value: 'Hindi', label: 'Hindi' },
                { value: 'Arabic', label: 'Arabic' },
                { value: 'Off', label: 'Off' },
              ], setSubtitleLanguage)}
            </div>
          </div>
        </section>

        {/* Integrations Section */}
        <section id="settings-integrations" className="bg-black/40 backdrop-blur-3xl border border-white/5 rounded-3xl p-6 md:p-8">
          <div className="mb-6 flex items-center gap-3">
            <SlidersHorizontal className="w-5 h-5" style={{ color: 'var(--fluid-theme, #8B5CF6)' }} />
            <div>
              <h2 className="text-xl font-semibold mb-1 text-white">Integrations</h2>
              <p className="text-white/60 text-sm">Optional external service credentials.</p>
            </div>
          </div>
          <label className="block">
            <span className="text-sm font-medium text-white">Febbox Token</span>
            <p className="text-xs text-white/45 mb-3">Enter your UI token from febbox.com. Stored on this device only.</p>
            <input
              type="password"
              value={febboxToken}
              onChange={(e) => setFebboxToken(e.target.value)}
              placeholder="Enter your febbox UI token"
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-white/25 focus:outline-none focus:border-white/30 transition-colors"
            />
          </label>
        </section>

        {/* Reset Section */}
        <section id="settings-reset" className="bg-black/40 backdrop-blur-3xl border border-white/5 rounded-3xl p-6 md:p-8">
          <div className="mb-6 flex items-center gap-3">
            <RotateCcw className="w-5 h-5" style={{ color: 'var(--fluid-theme, #8B5CF6)' }} />
            <div>
              <h2 className="text-xl font-semibold mb-1 text-white">Reset</h2>
              <p className="text-white/60 text-sm">Start fresh. Both actions can be undone right after by signing back in where synced.</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={clearWatchHistory}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/85 text-sm font-semibold transition-colors"
            >
              <EyeOff size={16} />
              Clear history
            </button>
            <button
              onClick={resetSettings}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-200 text-sm font-semibold transition-colors"
            >
              <Trash2 size={16} />
              Reset settings
            </button>
          </div>
          <div className="mt-6 flex items-center gap-2 text-xs text-white/40">
            <Check size={13} />
            Settings are saved automatically
          </div>
        </section>

      </div>

      <div className="mt-24 pb-8 relative border-t border-white/5 pt-10">
        <FlixoraSignature />
      </div>
    </div>
  );
};

export default SettingsView;
