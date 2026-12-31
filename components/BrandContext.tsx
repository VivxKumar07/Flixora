
import React, { createContext, useContext, useState, useEffect } from 'react';
import { BrandType, BrandConfig, FluidThemeType, CardDensityType, CornerStyleType, GlassIntensityType, BgQualityType, PreferredQualityType, SeekSecondsType, SubtitleLanguageType, SeasonalThemeType, HomeSectionConfig, HomeSectionId } from '../types';
import { BRAND_THEMES, THEME_COLORS } from '../constants';
import { useAuth } from './AuthContext';
import { useDevice } from '../hooks/useDevice';

interface BrandContextType {
  brand: BrandType;
  setBrand: (brand: BrandType) => void;
  fluidTheme: FluidThemeType;
  setFluidTheme: (theme: FluidThemeType) => void;
  episodeViewStyle: 'Carousel' | 'List';
  setEpisodeViewStyle: (style: 'Carousel' | 'List') => void;
  detailViewType: 'Page' | 'Modal';
  setDetailViewType: (type: 'Page' | 'Modal') => void;
  useImageLogos: boolean;
  setUseImageLogos: (use: boolean) => void;
  experimentalEffects: boolean;
  setExperimentalEffects: (val: boolean) => void;
  cardDensity: CardDensityType;
  setCardDensity: (density: CardDensityType) => void;
  cornerStyle: CornerStyleType;
  setCornerStyle: (style: CornerStyleType) => void;
  autoSkipIntro: boolean;
  setAutoSkipIntro: (val: boolean) => void;
  reducedMotion: boolean;
  setReducedMotion: (val: boolean) => void;
  glassIntensity: GlassIntensityType;
  setGlassIntensity: (val: GlassIntensityType) => void;
  glassSheen: boolean;
  setGlassSheen: (val: boolean) => void;
  showCardMeta: boolean;
  setShowCardMeta: (val: boolean) => void;
  bgQuality: BgQualityType;
  setBgQuality: (val: BgQualityType) => void;
  preferredQuality: PreferredQualityType;
  setPreferredQuality: (val: PreferredQualityType) => void;
  seekSeconds: SeekSecondsType;
  setSeekSeconds: (val: SeekSecondsType) => void;
  autoNextEpisode: boolean;
  setAutoNextEpisode: (val: boolean) => void;
  disableAdvertisements: boolean;
  setDisableAdvertisements: (val: boolean) => void;
  prioritizeLastServer: boolean;
  setPrioritizeLastServer: (val: boolean) => void;
  hideWatchedContent: boolean;
  setHideWatchedContent: (val: boolean) => void;
  spoilerMode: boolean;
  setSpoilerMode: (val: boolean) => void;
  seasonalTheme: SeasonalThemeType;
  setSeasonalTheme: (val: SeasonalThemeType) => void;
  newEpisodeNotifications: boolean;
  setNewEpisodeNotifications: (val: boolean) => void;
  liquidGlassEnabled: boolean;
  setLiquidGlassEnabled: (val: boolean) => void;
  subtitlesEnabled: boolean;
  setSubtitlesEnabled: (val: boolean) => void;
  subtitleLanguage: SubtitleLanguageType;
  setSubtitleLanguage: (val: SubtitleLanguageType) => void;
  febboxToken: string;
  setFebboxToken: (val: string) => void;
  homeSections: HomeSectionConfig[];
  setHomeSections: (sections: HomeSectionConfig[]) => void;
  moveHomeSection: (id: HomeSectionId, direction: -1 | 1) => void;
  toggleHomeSection: (id: HomeSectionId) => void;
  resetSettings: () => void;
  config: BrandConfig;
}

const BrandContext = createContext<BrandContextType | undefined>(undefined);

// The default home is layered but still lazy: one static category rail, a few
// poster rails, two landscape rails and one ranked rail. Everything fetches
// only when its row is near the viewport.
export const DEFAULT_HOME_SECTIONS: HomeSectionConfig[] = [
  { id: 'continueWatching', enabled: true },
  { id: 'moodBoard', enabled: true },
  { id: 'pickedForYou', enabled: true },
  { id: 'trendingMovies', enabled: true },
  { id: 'top10', enabled: true },
  { id: 'trendingSeries', enabled: true },
  { id: 'newReleases', enabled: true },
  { id: 'animeSpotlight', enabled: true },
  { id: 'hiddenGems', enabled: true },
  { id: 'awardWinners', enabled: false },
  { id: 'familyFavorites', enabled: false },
  { id: 'thrillerFix', enabled: false },
  { id: 'documentaries', enabled: false },
  { id: 'kDramaWave', enabled: false },
  { id: 'upcomingEpisodes', enabled: false },
  { id: 'recommendedForYou', enabled: false },
  { id: 'topRated', enabled: false },
  { id: 'indianCinema', enabled: false },
  { id: 'genreCollections', enabled: false },
];

export const HOME_SECTION_LABELS: Record<HomeSectionId, string> = {
  continueWatching: 'Continue Watching',
  moodBoard: 'Browse by Mood',
  pickedForYou: 'Picked for You',
  upcomingEpisodes: 'Airing This Week',
  recommendedForYou: 'Recommended for You',
  trendingMovies: 'Trending Movies',
  top10: 'Flixora Top 10',
  trendingSeries: 'Trending Series',
  newReleases: 'Fresh Releases',
  awardWinners: 'Award Winners',
  familyFavorites: 'Family Favorites',
  thrillerFix: 'Thriller Fix',
  documentaries: 'Documentaries',
  kDramaWave: 'K-Drama Wave',
  topRated: 'Critically Acclaimed',
  hiddenGems: 'Hidden Gems',
  animeSpotlight: 'Anime Spotlight',
  indianCinema: 'Indian Cinema',
  genreCollections: 'Genre Collections',
};

// Survives StrictMode remounts so a fresh migration isn't overwritten by
// older settings coming back from Firestore.
let homeSectionsMigrationPending = false;

export const BrandProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isMobile, isTV } = useDevice();
  const [brand, setBrand] = useState<BrandType>(() => {
    return (localStorage.getItem('flixora-brand') as BrandType) || 'Default';
  });
  const [fluidTheme, setFluidThemeState] = useState<FluidThemeType>(() => {
    const chosen = localStorage.getItem('flixora-theme-chosen-v2');
    if (!chosen) {
      return 'Default';
    }
    return (localStorage.getItem('flixora-theme') as FluidThemeType) || 'Default';
  });

  const setFluidTheme = (theme: FluidThemeType) => {
    localStorage.setItem('flixora-theme-chosen-v2', 'true');
    setFluidThemeState(theme);
  };
  const [episodeViewStyle, setEpisodeViewStyle] = useState<'Carousel' | 'List'>(() => {
    return (localStorage.getItem('flixora-episode-style') as 'Carousel' | 'List') || 'Carousel';
  });
  const [detailViewType, setDetailViewType] = useState<'Page' | 'Modal'>(() => {
    return (localStorage.getItem('flixora-detail-type') as 'Page' | 'Modal') || 'Page';
  });
  const [useImageLogos, setUseImageLogos] = useState<boolean>(() => {
    return localStorage.getItem('flixora-use-image-logos') !== 'false';
  });
  const [experimentalEffects, setExperimentalEffects] = useState<boolean>(() => {
    return localStorage.getItem('flixora-experimental-effects') === 'true';
  });
  const [cardDensity, setCardDensity] = useState<CardDensityType>(() => {
    return (localStorage.getItem('flixora-card-density') as CardDensityType) || 'Standard';
  });
  const [cornerStyle, setCornerStyle] = useState<CornerStyleType>(() => {
    return (localStorage.getItem('flixora-corner-style') as CornerStyleType) || 'Rounded';
  });
  const [autoSkipIntro, setAutoSkipIntro] = useState<boolean>(() => {
    return localStorage.getItem('flixora-auto-skip') === 'true';
  });
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    return localStorage.getItem('flixora-reduced-motion') === 'true';
  });
  const [glassIntensity, setGlassIntensity] = useState<GlassIntensityType>(() => {
    return (localStorage.getItem('flixora-glass-intensity') as GlassIntensityType) || 'Standard';
  });
  const [glassSheen, setGlassSheen] = useState<boolean>(() => {
    return localStorage.getItem('flixora-glass-sheen') !== 'false';
  });
  const [showCardMeta, setShowCardMeta] = useState<boolean>(() => {
    return localStorage.getItem('flixora-show-card-meta') !== 'false';
  });
  const [bgQuality, setBgQuality] = useState<BgQualityType>(() => {
    return (localStorage.getItem('flixora-bg-quality') as BgQualityType) || 'Performance';
  });

  const [preferredQuality, setPreferredQuality] = useState<PreferredQualityType>(() => {
    return (localStorage.getItem('flixora-preferred-quality') as PreferredQualityType) || 'Auto';
  });
  const [seekSeconds, setSeekSeconds] = useState<SeekSecondsType>(() => {
    const saved = Number(localStorage.getItem('flixora-seek-seconds'));
    return ([5, 10, 15, 30] as number[]).includes(saved) ? (saved as SeekSecondsType) : 10;
  });
  const [autoNextEpisode, setAutoNextEpisode] = useState<boolean>(() => {
    return localStorage.getItem('flixora-auto-next') !== 'false';
  });
  const [disableAdvertisements, setDisableAdvertisements] = useState<boolean>(() => {
    return localStorage.getItem('flixora-disable-ads') === 'true';
  });
  const [prioritizeLastServer, setPrioritizeLastServer] = useState<boolean>(() => {
    return localStorage.getItem('flixora-prioritize-server') === 'true';
  });
  const [hideWatchedContent, setHideWatchedContent] = useState<boolean>(() => {
    return localStorage.getItem('flixora-hide-watched') === 'true';
  });
  const [spoilerMode, setSpoilerMode] = useState<boolean>(() => {
    return localStorage.getItem('flixora-spoiler-mode') === 'true';
  });
  const [seasonalTheme, setSeasonalTheme] = useState<SeasonalThemeType>(() => {
    const saved = localStorage.getItem('flixora-seasonal-theme');
    if (saved === 'Christmas') return 'NewYear2027';
    if (saved === 'Auto' || saved === 'Off' || saved === 'Halloween' || saved === 'NewYear2027') {
      return saved;
    }
    return 'Auto';
  });
  const [newEpisodeNotifications, setNewEpisodeNotifications] = useState<boolean>(() => {
    return localStorage.getItem('flixora-new-episode-notifications') !== 'false';
  });
  const [liquidGlassEnabled, setLiquidGlassEnabled] = useState<boolean>(() => {
    return localStorage.getItem('flixora-liquid-glass') !== 'false';
  });
  const [subtitlesEnabled, setSubtitlesEnabled] = useState<boolean>(() => {
    return localStorage.getItem('flixora-subtitles') !== 'false';
  });
  const [subtitleLanguage, setSubtitleLanguage] = useState<SubtitleLanguageType>(() => {
    return (localStorage.getItem('flixora-subtitle-language') as SubtitleLanguageType) || 'English';
  });
  const [febboxToken, setFebboxToken] = useState<string>(() => {
    return localStorage.getItem('flixora-febbox-token') || '';
  });
  const [homeSections, setHomeSections] = useState<HomeSectionConfig[]>(() => {
    try {
      // One-time migration from the old fourteen-row layout to the lighter one.
      if (localStorage.getItem('flixora-home-sections-v6') !== '1') {
        localStorage.setItem('flixora-home-sections-v6', '1');
        homeSectionsMigrationPending = true;
      }
      // StrictMode invokes the initializer twice; keep the lightweight layout
      // for both invocations of the migration render.
      if (homeSectionsMigrationPending) return DEFAULT_HOME_SECTIONS;
      const saved = JSON.parse(localStorage.getItem('flixora-home-sections') || 'null');
      if (!Array.isArray(saved)) return DEFAULT_HOME_SECTIONS;
      const validIds = new Set(DEFAULT_HOME_SECTIONS.map(s => s.id));
      const ordered: HomeSectionConfig[] = saved
        .filter((s: any) => s && validIds.has(s.id))
        .map((s: any) => ({ id: s.id as HomeSectionId, enabled: !!s.enabled }));
      DEFAULT_HOME_SECTIONS.forEach((s) => {
        if (!ordered.some((o) => o.id === s.id)) ordered.push({ ...s });
      });
      return ordered;
    } catch {
      return DEFAULT_HOME_SECTIONS;
    }
  });

  const [config, setConfig] = useState<BrandConfig>(BRAND_THEMES[brand] || BRAND_THEMES.Default);

  const moveHomeSection = (id: HomeSectionId, direction: -1 | 1) => {
    setHomeSections((prev) => {
      const index = prev.findIndex((s) => s.id === id);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  };

  const toggleHomeSection = (id: HomeSectionId) => {
    setHomeSections((prev) => prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)));
  };

  const resetSettings = () => {
    [
      'flixora-brand', 'flixora-theme', 'flixora-theme-chosen-v2', 'flixora-episode-style',
      'flixora-detail-type', 'flixora-use-image-logos', 'flixora-experimental-effects',
      'flixora-card-density', 'flixora-corner-style', 'flixora-auto-skip',
      'flixora-reduced-motion', 'flixora-glass-intensity', 'flixora-glass-sheen',
      'flixora-show-card-meta', 'flixora-bg-quality', 'flixora-preferred-quality',
      'flixora-seek-seconds', 'flixora-auto-next', 'flixora-disable-ads',
      'flixora-prioritize-server', 'flixora-hide-watched', 'flixora-spoiler-mode',
      'flixora-seasonal-theme', 'flixora-new-episode-notifications',
      'flixora-liquid-glass', 'flixora-subtitles', 'flixora-subtitle-language',
      'flixora-febbox-token', 'flixora-home-sections', 'flixora-home-sections-v6'
    ].forEach((key) => localStorage.removeItem(key));
    window.location.reload();
  };

  const { user, syncSettingsToFirestore, fetchSettingsFromFirestore } = useAuth();
  const [hasLoadedSettings, setHasLoadedSettings] = useState(false);

  useEffect(() => {
    const loadSettings = async () => {
      if (user) {
        const settings = await fetchSettingsFromFirestore();
        if (settings) {
          if (settings.brand) setBrand(settings.brand);
          if (settings.fluidTheme) {
            const chosen = localStorage.getItem('flixora-theme-chosen-v2');
            if (chosen) {
              setFluidThemeState(settings.fluidTheme);
            } else {
              setFluidThemeState('Default');
            }
          }
          if (settings.episodeViewStyle) setEpisodeViewStyle(settings.episodeViewStyle);
          if (settings.detailViewType) setDetailViewType(settings.detailViewType);
          if (settings.useImageLogos !== undefined) setUseImageLogos(settings.useImageLogos);
          if (settings.experimentalEffects !== undefined) setExperimentalEffects(settings.experimentalEffects);
          if (settings.cardDensity) setCardDensity(settings.cardDensity);
          if (settings.cornerStyle) setCornerStyle(settings.cornerStyle);
          if (settings.glassIntensity) setGlassIntensity(settings.glassIntensity);
          if (settings.bgQuality) setBgQuality(settings.bgQuality);
          if (settings.preferredQuality) setPreferredQuality(settings.preferredQuality);
          if (settings.seekSeconds) setSeekSeconds(settings.seekSeconds);
          if (settings.subtitleLanguage) setSubtitleLanguage(settings.subtitleLanguage);
          if (settings.seasonalTheme) {
            const migratedSeasonal =
              (settings.seasonalTheme as string) === 'Christmas'
                ? 'NewYear2027'
                : settings.seasonalTheme;
            setSeasonalTheme(migratedSeasonal as SeasonalThemeType);
          }
          if (settings.febboxToken !== undefined) setFebboxToken(settings.febboxToken);
          if (settings.homeSections?.length && !homeSectionsMigrationPending) {
            const validIds = new Set(DEFAULT_HOME_SECTIONS.map(s => s.id));
            const normalized = settings.homeSections
              .filter((s: any) => s && validIds.has(s.id))
              .map((s: any) => ({ id: s.id as HomeSectionId, enabled: !!s.enabled }));
            DEFAULT_HOME_SECTIONS.forEach((s) => {
              if (!normalized.some((o) => o.id === s.id)) normalized.push({ ...s });
            });
            setHomeSections(normalized);
          }
          homeSectionsMigrationPending = false;
          const boolFields: Array<[keyof typeof settings, (v: boolean) => void]> = [
            ['autoSkipIntro', setAutoSkipIntro],
            ['reducedMotion', setReducedMotion],
            ['glassSheen', setGlassSheen],
            ['showCardMeta', setShowCardMeta],
            ['autoNextEpisode', setAutoNextEpisode],
            ['disableAdvertisements', setDisableAdvertisements],
            ['prioritizeLastServer', setPrioritizeLastServer],
            ['hideWatchedContent', setHideWatchedContent],
            ['spoilerMode', setSpoilerMode],
            ['newEpisodeNotifications', setNewEpisodeNotifications],
            ['liquidGlassEnabled', setLiquidGlassEnabled],
            ['subtitlesEnabled', setSubtitlesEnabled],
          ];
          boolFields.forEach(([key, setter]) => {
            if (settings[key] !== undefined) setter(!!settings[key]);
          });
        }
      }
      setHasLoadedSettings(true);
    };
    
    if (user && !hasLoadedSettings) {
      loadSettings();
    }
  }, [user, fetchSettingsFromFirestore, hasLoadedSettings]);

  useEffect(() => {
    // Sync to Firestore whenever these change, if initialized
    if (user && hasLoadedSettings) {
      syncSettingsToFirestore({
        brand,
        fluidTheme,
        episodeViewStyle,
        detailViewType,
        useImageLogos,
        experimentalEffects,
        cardDensity,
        cornerStyle,
        autoSkipIntro,
        reducedMotion,
        glassIntensity,
        glassSheen,
        showCardMeta,
        bgQuality,
        preferredQuality,
        seekSeconds,
        autoNextEpisode,
        disableAdvertisements,
        prioritizeLastServer,
        hideWatchedContent,
        spoilerMode,
        seasonalTheme,
        newEpisodeNotifications,
        liquidGlassEnabled,
        subtitlesEnabled,
        subtitleLanguage,
        febboxToken,
        homeSections
      });
    }
  }, [user, hasLoadedSettings, brand, fluidTheme, episodeViewStyle, detailViewType, useImageLogos, experimentalEffects, cardDensity, cornerStyle, autoSkipIntro, reducedMotion, glassIntensity, glassSheen, showCardMeta, bgQuality, preferredQuality, seekSeconds, autoNextEpisode, disableAdvertisements, prioritizeLastServer, hideWatchedContent, spoilerMode, seasonalTheme, newEpisodeNotifications, liquidGlassEnabled, subtitlesEnabled, subtitleLanguage, febboxToken, homeSections, syncSettingsToFirestore]);

  useEffect(() => {
    const activeBrand = BRAND_THEMES[brand] || BRAND_THEMES.Default;
    setConfig(activeBrand);
    localStorage.setItem('flixora-brand', brand);
    
    const root = document.documentElement;
    root.style.setProperty('--primary', activeBrand.primary);
    root.style.setProperty('--bg', activeBrand.bg);
    root.style.setProperty('--font-main', activeBrand.font);
    root.style.setProperty('--radius-main', activeBrand.radius);
  }, [brand]);

  useEffect(() => {
    localStorage.setItem('flixora-theme', fluidTheme);
    const root = document.documentElement;
    
    // Disable dynamic colors on mobile/TV and use a standard high-contrast look
    // Unless specifically enabled by the user in experimental effects
    const isSpecialDevice = (isMobile || isTV) && !experimentalEffects;
    const effectiveTheme = isSpecialDevice ? 'Noir' : fluidTheme;
    const themeColor = THEME_COLORS[effectiveTheme] || THEME_COLORS.Default;

    root.style.setProperty('--fluid-theme', themeColor);

    if (effectiveTheme === 'Default' || isSpecialDevice) {
      root.style.setProperty('--fluid-theme-btn-bg', effectiveTheme === 'Default' ? '#F5C86B' : 'white');
      root.style.setProperty('--fluid-theme-btn-text', '#09090B');
      root.style.setProperty('--fluid-theme-nav-bg', effectiveTheme === 'Default' ? '#F5C86B' : 'white');
      root.style.setProperty('--fluid-theme-nav-text', '#09090B');
      root.style.setProperty(
        '--fluid-theme-nav-bottom-bg',
        effectiveTheme === 'Default' ? 'rgba(245, 200, 107, 0.22)' : 'rgba(255,255,255,0.15)'
      );
    } else {
      root.style.setProperty('--fluid-theme-btn-bg', themeColor);
      root.style.setProperty('--fluid-theme-btn-text', 'white');
      root.style.setProperty('--fluid-theme-nav-bg', themeColor);
      root.style.setProperty('--fluid-theme-nav-text', 'white');
      root.style.setProperty('--fluid-theme-nav-bottom-bg', themeColor);
    }
  }, [fluidTheme, isMobile, isTV, experimentalEffects]);

  useEffect(() => {
    localStorage.setItem('flixora-episode-style', episodeViewStyle);
  }, [episodeViewStyle]);

  useEffect(() => {
    localStorage.setItem('flixora-detail-type', detailViewType);
  }, [detailViewType]);

  useEffect(() => {
    localStorage.setItem('flixora-use-image-logos', useImageLogos.toString());
  }, [useImageLogos]);

  useEffect(() => {
    localStorage.setItem('flixora-experimental-effects', experimentalEffects.toString());
  }, [experimentalEffects]);

  useEffect(() => {
    localStorage.setItem('flixora-card-density', cardDensity);
  }, [cardDensity]);

  useEffect(() => {
    localStorage.setItem('flixora-corner-style', cornerStyle);
    const radiusMap: Record<CornerStyleType, string> = {
      Sharp: '6px',
      Rounded: '16px',
      Pill: '24px'
    };
    document.documentElement.style.setProperty('--card-radius', radiusMap[cornerStyle]);
  }, [cornerStyle]);

  useEffect(() => {
    localStorage.setItem('flixora-auto-skip', autoSkipIntro.toString());
  }, [autoSkipIntro]);

  useEffect(() => {
    localStorage.setItem('flixora-reduced-motion', reducedMotion.toString());
  }, [reducedMotion]);

  useEffect(() => {
    localStorage.setItem('flixora-glass-intensity', glassIntensity);
    const blurMap: Record<GlassIntensityType, string> = {
      Subtle: '12px',
      Standard: '24px',
      Frosted: '38px'
    };
    document.documentElement.style.setProperty('--glass-blur', blurMap[glassIntensity]);
  }, [glassIntensity]);

  useEffect(() => {
    localStorage.setItem('flixora-glass-sheen', glassSheen.toString());
  }, [glassSheen]);

  useEffect(() => {
    localStorage.setItem('flixora-show-card-meta', showCardMeta.toString());
  }, [showCardMeta]);

  useEffect(() => {
    localStorage.setItem('flixora-bg-quality', bgQuality);
  }, [bgQuality]);

  useEffect(() => {
    localStorage.setItem('flixora-preferred-quality', preferredQuality);
    localStorage.setItem('flixora-seek-seconds', seekSeconds.toString());
    localStorage.setItem('flixora-auto-next', autoNextEpisode.toString());
    localStorage.setItem('flixora-disable-ads', disableAdvertisements.toString());
    localStorage.setItem('flixora-prioritize-server', prioritizeLastServer.toString());
    localStorage.setItem('flixora-hide-watched', hideWatchedContent.toString());
    localStorage.setItem('flixora-spoiler-mode', spoilerMode.toString());
    localStorage.setItem('flixora-seasonal-theme', seasonalTheme);
    localStorage.setItem('flixora-new-episode-notifications', newEpisodeNotifications.toString());
    localStorage.setItem('flixora-liquid-glass', liquidGlassEnabled.toString());
    localStorage.setItem('flixora-subtitles', subtitlesEnabled.toString());
    localStorage.setItem('flixora-subtitle-language', subtitleLanguage);
    localStorage.setItem('flixora-febbox-token', febboxToken);
    localStorage.setItem('flixora-home-sections', JSON.stringify(homeSections));

    const now = new Date();
    const month = now.getMonth();
    const day = now.getDate();
    const isNewYearWindow = (month === 11 && day >= 26) || month === 0;
    const resolvedSeasonal =
      seasonalTheme === 'Auto'
        ? isNewYearWindow
          ? 'NewYear2027'
          : month === 9
          ? 'Halloween'
          : ''
        : seasonalTheme === 'Off'
        ? ''
        : seasonalTheme;

    document.documentElement.dataset.seasonalTheme = resolvedSeasonal;
    document.documentElement.classList.toggle('reduce-motion', reducedMotion);
    document.documentElement.classList.toggle('no-liquid-glass', !liquidGlassEnabled);
    document.documentElement.classList.toggle('spoiler-mode', spoilerMode);
  }, [preferredQuality, seekSeconds, autoNextEpisode, disableAdvertisements, prioritizeLastServer, hideWatchedContent, spoilerMode, seasonalTheme, newEpisodeNotifications, liquidGlassEnabled, subtitlesEnabled, subtitleLanguage, febboxToken, homeSections, reducedMotion]);

  return (
    <BrandContext.Provider value={{
      brand, setBrand,
      fluidTheme, setFluidTheme,
      episodeViewStyle, setEpisodeViewStyle,
      detailViewType, setDetailViewType,
      useImageLogos, setUseImageLogos,
      experimentalEffects, setExperimentalEffects,
      cardDensity, setCardDensity,
      cornerStyle, setCornerStyle,
      autoSkipIntro, setAutoSkipIntro,
      reducedMotion, setReducedMotion,
      glassIntensity, setGlassIntensity,
      glassSheen, setGlassSheen,
      showCardMeta, setShowCardMeta,
      bgQuality, setBgQuality,
      preferredQuality, setPreferredQuality,
      seekSeconds, setSeekSeconds,
      autoNextEpisode, setAutoNextEpisode,
      disableAdvertisements, setDisableAdvertisements,
      prioritizeLastServer, setPrioritizeLastServer,
      hideWatchedContent, setHideWatchedContent,
      spoilerMode, setSpoilerMode,
      seasonalTheme, setSeasonalTheme,
      newEpisodeNotifications, setNewEpisodeNotifications,
      liquidGlassEnabled, setLiquidGlassEnabled,
      subtitlesEnabled, setSubtitlesEnabled,
      subtitleLanguage, setSubtitleLanguage,
      febboxToken, setFebboxToken,
      homeSections, setHomeSections,
      moveHomeSection, toggleHomeSection, resetSettings,
      config
    }}>
      <div style={{ fontFamily: config.font }}>
        {children}
      </div>
    </BrandContext.Provider>
  );
};

export const useBrand = () => {
  const context = useContext(BrandContext);
  if (!context) throw new Error("useBrand must be used within a BrandProvider");
  return context;
};
