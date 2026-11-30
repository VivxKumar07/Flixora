import React, { useEffect, useRef, useState, useCallback } from 'react';
import Hls from 'hls.js';
import { useStream, getDownloadsUrl, withFebboxToken } from '../hooks/useStream';
import { useBrand } from './BrandContext';
import { tmdb } from '../lib/tmdb';
import { isMp4 } from '../lib/attachSource';
import { 
  ArrowLeft, 
  Play, 
  Pause, 
  Volume2, 
  VolumeX, 
  Maximize, 
  Settings, 
  RotateCcw, 
  RotateCw, 
  PictureInPicture, 
  Cast, 
  Subtitles,
  Server,
  Download,
  ChevronRight,
  ChevronLeft,
  Check,
  SkipForward,
  Copy,
  Zap,
  Monitor,
  Video,
  Users,
  Type,
  CheckSquare
} from 'lucide-react';
import { motion as m, AnimatePresence } from 'framer-motion';
const motion = m as any;

function formatTime(seconds: number) {
  if (isNaN(seconds) || seconds < 0) return '0:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const HERO_LOGO_CACHE_KEY = 'flixora-hero-logos';

function readHeroLogoCache(): Record<string, string> {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(HERO_LOGO_CACHE_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function rememberHeroLogo(key: string, filePath: string) {
  try {
    const cache = readHeroLogoCache();
    if (cache[key] === filePath) return;
    cache[key] = filePath;
    sessionStorage.setItem(HERO_LOGO_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Session storage can be unavailable; playback/logo rendering still works.
  }
}

function resolvePlayerImage(value?: string | null, size = 'w500') {
  if (!value) return null;
  return value.startsWith('/') ? tmdb.getImage(value, size) : value;
}

const OS_LANGUAGE_CODES: Record<string, string> = {
  english: 'en', en: 'en',
  spanish: 'es', es: 'es',
  french: 'fr', fr: 'fr',
  german: 'de', de: 'de',
  hindi: 'hi', hi: 'hi',
  arabic: 'ar', ar: 'ar',
};

function subtitleLanguageCode(value?: string | null) {
  const raw = String(value || '').trim().toLowerCase();
  if (!raw) return 'und';
  if (OS_LANGUAGE_CODES[raw]) return OS_LANGUAGE_CODES[raw];
  const match = raw.match(/\b(eng|en|spa|es|fre|fr|ger|de|hin|hi|ara|ar)\b/);
  return match ? OS_LANGUAGE_CODES[match[1]] || match[1] : 'und';
}

function normalizeSubtitleTrack(sub: any) {
  const label = sub?.label || sub?.name || 'Subtitle';
  return {
    ...sub,
    label,
    language: sub?.language || sub?.lang || subtitleLanguageCode(label),
  };
}

export function CustomPlayer({ 
  tmdbId, 
  season, 
  episode, 
  title = "Video Player", 
  onBack,
  year,
  duration: durationProp,
  rating,
  description,
  backdrop,
  logo,
  poster,
  onEpisodeChange
}: { 
  tmdbId: number;
  season?: number;
  episode?: number;
  title?: string;
  onBack?: () => void;
  year?: string;
  duration?: string;
  rating?: string | number;
  description?: string;
  backdrop?: string;
  logo?: string;
  poster?: string;
  onEpisodeChange?: (season: number, episode: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  
  const { sources, subtitles = [], meta, loading, error, retry: retryStream } = useStream(tmdbId, season, episode);
  const [useEmbedFallback, setUseEmbedFallback] = useState(false);
  const [embedProviders, setEmbedProviders] = useState<{ key: string; label: string; url: string }[]>([]);
  const [activeEmbedIdx, setActiveEmbedIdx] = useState(0);

  useEffect(() => {
    setUseEmbedFallback(false);
    setActiveEmbedIdx(0);
  }, [tmdbId, season, episode]);

  useEffect(() => {
    if (!useEmbedFallback || !tmdbId) return;
    let cancelled = false;
    const isTv = !!(season && episode);
    const fallbackList = [
      {
        key: 'cinezo',
        label: 'Cinezo',
        url: isTv
          ? `https://player.cinezo.live/embed/tv/${tmdbId}/${season}/${episode}`
          : `https://player.cinezo.live/embed/movie/${tmdbId}`,
      },
      {
        key: 'vidlink',
        label: 'VidLink',
        url: isTv
          ? `https://vidlink.pro/tv/${tmdbId}/${season}/${episode}`
          : `https://vidlink.pro/movie/${tmdbId}`,
      },
      {
        key: 'vidsrc_to',
        label: 'VidSrc.to',
        url: isTv
          ? `https://vidsrc.to/embed/tv/${tmdbId}/${season}/${episode}`
          : `https://vidsrc.to/embed/movie/${tmdbId}`,
      },
    ];
    const params = new URLSearchParams({ id: String(tmdbId) });
    if (isTv) {
      params.set('season', String(season));
      params.set('episode', String(episode));
    }
    fetch(`/api/embeds?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        if (!cancelled) {
          setEmbedProviders(Array.isArray(list) && list.length > 0 ? list : fallbackList);
        }
      })
      .catch(() => {
        if (!cancelled) setEmbedProviders(fallbackList);
      });
    return () => {
      cancelled = true;
    };
  }, [useEmbedFallback, tmdbId, season, episode]);

  const [localMeta, setLocalMeta] = useState<{
    year?: string;
    duration?: string;
    rating?: string;
    description?: string;
  } | null>(null);

  const currentMeta = {
    year: year || meta?.year || localMeta?.year,
    duration: durationProp || meta?.duration || localMeta?.duration,
    rating: rating ? String(rating) : (meta?.rating || localMeta?.rating),
    description: description || meta?.description || localMeta?.description,
  };

  const [resolvedTitle, setResolvedTitle] = useState(title);
  useEffect(() => setResolvedTitle(title), [title]);
  const displayTitle = resolvedTitle && resolvedTitle !== 'Loading...' ? resolvedTitle : (season !== undefined ? 'TV Show' : 'Movie');

  const getFullDescription = (desc?: string) => {
    return desc?.trim() || "No overview available for this title.";
  };

  const [playerSubs, setPlayerSubs] = useState<any[]>([]);

  useEffect(() => {
     if (subtitles && subtitles.length > 0) {
        setPlayerSubs(subtitles.map(normalizeSubtitleTrack));
     }
  }, [subtitles]);

  const getFormattedServerName = (name: string) => {
    if (!name) return "";
    return name.charAt(0).toUpperCase() + name.slice(1);
  };

  const [availableQualities, setAvailableQualities] = useState<string[]>(['Auto']);
  
  // Custom Subtitle Styling States
  const getSubLS = (key: string, def: any) => {
    try {
      const v = localStorage.getItem(`sub_${key}`);
      return v !== null ? JSON.parse(v) : def;
    } catch { return def; }
  };

  const [subTextStyle, setSubTextStyle] = useState(() => getSubLS('textStyle', 'Default'));
  const [subBold, setSubBold] = useState(() => getSubLS('bold', false));
  const [subColor, setSubColor] = useState(() => getSubLS('color', 'white'));
  const [subBgColor, setSubBgColor] = useState(() => getSubLS('bgColor', 'rgba(0,0,0,0.5)'));
  const [subTransparency, setSubTransparency] = useState(() => getSubLS('transparency', 100));
  const [subTextSizePreset, setSubTextSizePreset] = useState(() => getSubLS('textSizePreset', 'Medium'));
  const [subTextSize, setSubTextSize] = useState(() => getSubLS('textSize', 100));
  const [subShadow, setSubShadow] = useState(() => getSubLS('shadow', 'Shadow'));
  const [subPosition, setSubPosition] = useState(() => getSubLS('position', 'Middle'));
  const [subVerticalPosition, setSubVerticalPosition] = useState(() => getSubLS('verticalPosition', 'Mid'));
  const [currentCues, setCurrentCues] = useState<any[]>([]);
  const [subDelay, setSubDelay] = useState<number>(() => {
    try {
      const v = localStorage.getItem('sub_delay');
      return v !== null ? JSON.parse(v) : 0;
    } catch { return 0; }
  });

  useEffect(() => {
    localStorage.setItem('sub_delay', JSON.stringify(subDelay));
  }, [subDelay]);

  const subDelayRef = useRef(subDelay);
  useEffect(() => {
    subDelayRef.current = subDelay;
  }, [subDelay]);

  const [subFixCap, setSubFixCap] = useState(() => getSubLS('fixCap', false));
  const [subBgOpacity, setSubBgOpacity] = useState(() => getSubLS('bgOpacity', 50));
  const [subBgBlur, setSubBgBlur] = useState(() => getSubLS('bgBlur', true));
  const [subBgBlurIntensity, setSubBgBlurIntensity] = useState(() => getSubLS('bgBlurIntensity', 50));
  const [showAdvancedSubSettings, setShowAdvancedSubSettings] = useState(false);

  useEffect(() => {
    localStorage.setItem('sub_textStyle', JSON.stringify(subTextStyle));
    localStorage.setItem('sub_bold', JSON.stringify(subBold));
    localStorage.setItem('sub_color', JSON.stringify(subColor));
    localStorage.setItem('sub_bgColor', JSON.stringify(subBgColor));
    localStorage.setItem('sub_transparency', JSON.stringify(subTransparency));
    localStorage.setItem('sub_textSizePreset', JSON.stringify(subTextSizePreset));
    localStorage.setItem('sub_textSize', JSON.stringify(subTextSize));
    localStorage.setItem('sub_shadow', JSON.stringify(subShadow));
    localStorage.setItem('sub_position', JSON.stringify(subPosition));
    localStorage.setItem('sub_verticalPosition', JSON.stringify(subVerticalPosition));
    localStorage.setItem('sub_fixCap', JSON.stringify(subFixCap));
    localStorage.setItem('sub_bgOpacity', JSON.stringify(subBgOpacity));
    localStorage.setItem('sub_bgBlur', JSON.stringify(subBgBlur));
    localStorage.setItem('sub_bgBlurIntensity', JSON.stringify(subBgBlurIntensity));
  }, [subTextStyle, subBold, subColor, subBgColor, subTransparency, subTextSizePreset, subTextSize, subShadow, subPosition, subVerticalPosition, subFixCap, subBgOpacity, subBgBlur, subBgBlurIntensity]);

  const {
    autoSkipIntro,
    preferredQuality,
    seekSeconds,
    autoNextEpisode,
    prioritizeLastServer,
    subtitlesEnabled,
    subtitleLanguage,
    disableAdvertisements,
    reducedMotion,
  } = useBrand();

  const [activeCustomizeSubtitles, setActiveCustomizeSubtitles] = useState(false);
  const [activeOsSearch, setActiveOsSearch] = useState(false);
  
  const [osQuery, setOsQuery] = useState('');
  const [osResults, setOsResults] = useState<any[]>([]);
  const [isOsLoading, setIsOsLoading] = useState(false);
  const [osError, setOsError] = useState<string | null>(null);

  const osLastRunKeyRef = useRef('');
  const osQueryModeRef = useRef<'auto' | 'manual'>('auto');

  const buildOsSearchKey = (query: string, isManualSearch: boolean) =>
    [isManualSearch ? 'manual' : 'auto', query.trim(), tmdbId, season ?? '', episode ?? '', subtitleLanguage].join(':');

  const autoSearch = useCallback(async (query: string, isManualSearch = false) => {
    const trimmed = query.trim();
    if (!trimmed && !tmdbId) return;
    osLastRunKeyRef.current = buildOsSearchKey(trimmed, isManualSearch);
    setIsOsLoading(true);
    setOsError(null);
    try {
       const searchParams = new URLSearchParams();
       const languageCode = subtitleLanguage === 'Off'
         ? ''
         : (OS_LANGUAGE_CODES[subtitleLanguage.toLowerCase()] || subtitleLanguage.toLowerCase());
       if (languageCode) searchParams.append('languages', languageCode);

       if (!isManualSearch && tmdbId) {
         let idStr = String(tmdbId);
         if (idStr.startsWith("tt")) {
           searchParams.append("imdb_id", idStr);
         } else {
           searchParams.append("tmdb_id", idStr);
         }
         if (season && episode) {
           searchParams.append("season_number", season.toString());
           searchParams.append("episode_number", episode.toString());
         }
       } else {
         searchParams.append("query", trimmed);
       }

       const res = await fetch(`/api/subtitles/search?${searchParams.toString()}`);
       const data = await res.json().catch(() => ({}));
       if (!res.ok) throw new Error(data?.error || "Failed to search OpenSubtitles API");

       if (data.data && Array.isArray(data.data)) {
          setOsResults(data.data.slice(0, 10));
          if (data.data.length === 0) setOsError("No subtitles found.");
       } else {
          setOsResults([]);
          setOsError("No subtitles found.");
       }
    } catch(err) {
       setOsError(err instanceof Error ? err.message : "Failed to fetch subtitles.");
       setOsResults([]);
    } finally {
       setIsOsLoading(false);
    }
  }, [tmdbId, season, episode, subtitleLanguage]);

  useEffect(() => {
    if (!activeOsSearch) return;
    if (!osQuery.trim()) {
      if (!displayTitle || displayTitle === 'TV Show' || displayTitle === 'Movie') return;
      let q = displayTitle;
      if (season && episode) {
        q += ` S${season.toString().padStart(2, '0')}E${episode.toString().padStart(2, '0')}`;
      }
      osQueryModeRef.current = 'auto';
      setOsQuery(q);
      return;
    }

    const isManual = osQueryModeRef.current === 'manual';
    const key = buildOsSearchKey(osQuery, isManual);
    if (osLastRunKeyRef.current === key) return;
    osLastRunKeyRef.current = key;
    autoSearch(osQuery, isManual);
  }, [activeOsSearch, displayTitle, season, episode, osQuery, autoSearch]);

  const searchOpenSubtitles = async (e: React.FormEvent) => {
    e.preventDefault();
    osQueryModeRef.current = 'manual';
    autoSearch(osQuery, true);
  };

  const addOsSubtitle = async (sub: any) => {
    try {
      const fileId = sub.attributes?.files?.[0]?.file_id;
      if (!fileId) throw new Error("File ID not found");
      
      const res = await fetch("/api/subtitles/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file_id: fileId })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Failed to get download link");
      
      let finalUrl = data.link;
      if (data.vtt_content) {
        const blob = new Blob([data.vtt_content], { type: "text/vtt" });
        finalUrl = URL.createObjectURL(blob);
      }
      
      const newSub = {
         label: `OS: ${sub.attributes.files[0].file_name.slice(0, 15)}`,
         file: finalUrl,
         source: 'OpenSubtitles',
         language: subtitleLanguageCode(sub.attributes?.language)
      };
      setPlayerSubs(prev => [...prev, newSub]);
      setSubtitlesOption(newSub.label);
      setActiveOsSearch(false);
      setActiveSettingsTab('main');
    } catch(err) {
      setOsError(err instanceof Error ? err.message : "Failed to download subtitle.");
    }
  };

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [showMobileVolume, setShowMobileVolume] = useState(false);
  const [skipSegmentsOption, setSkipSegmentsOption] = useState(() =>
    autoSkipIntro ? 'Auto-Skip Intros (Real)' : 'Off'
  );
  
  const [videoBrightness, setVideoBrightness] = useState(100);
  const [videoContrast, setVideoContrast] = useState(100);
  const [videoSaturation, setVideoSaturation] = useState(100);
  const [volumeBoost, setVolumeBoost] = useState(100); // 100 to 600

  const audioContextRef = useRef<any>(null);
  const gainNodeRef = useRef<any>(null);

  useEffect(() => {
    if (!videoRef.current) return;
    const handleContextInit = () => {
      try {
        const AudioContextCtor = window.AudioContext || (window as any).webkitAudioContext;
        if (!audioContextRef.current && AudioContextCtor) {
           const ctx = new AudioContextCtor();
           audioContextRef.current = ctx;
           const source = ctx.createMediaElementSource(videoRef.current!);
           const gainNode = ctx.createGain();
           source.connect(gainNode);
           gainNode.connect(ctx.destination);
           gainNodeRef.current = gainNode;
           gainNode.gain.value = volumeBoost / 100;
        } else if (audioContextRef.current?.state === 'suspended') {
           audioContextRef.current.resume();
        }
      } catch (e) {
        console.warn("AudioContext setup failed:", e);
      }
    };
    
    const v = videoRef.current;
    v.addEventListener('play', handleContextInit, { once: true });
    return () => {
      v.removeEventListener('play', handleContextInit);
    };
  }, []);

  useEffect(() => {
    if (gainNodeRef.current) {
       gainNodeRef.current.gain.value = volumeBoost / 100;
    }
  }, [volumeBoost]);

  useEffect(() => {
    if (!showControls) {
      setShowMobileVolume(false);
    }
  }, [showControls]);

  // TheIntroDB integration — timestamps are normalized before they reach the UI.
  type SkipSegmentType = 'intro' | 'recap' | 'credits' | 'preview';
  type NormalizedSkipSegment = {
    id: string;
    type: SkipSegmentType;
    label: string;
    startMs: number;
    endMs: number;
  };

  const [skipSegments, setSkipSegments] = useState<any>(null);
  const autoSkippedSegmentsRef = useRef<Set<string>>(new Set());
  const legacyAutoSkipRef = useRef({ intro: false, outro: false });

  useEffect(() => {
    if (!tmdbId) return;
    let isMounted = true;
    const controller = new AbortController();
    const fetchSegments = async () => {
      try {
        const params = new URLSearchParams({
          tmdb_id: String(tmdbId),
          type: season !== undefined && episode !== undefined ? 'tv' : 'movie',
        });
        if (duration && Number.isFinite(duration) && duration > 0) {
          params.set('duration_ms', String(Math.round(duration * 1000)));
        }
        if (season !== undefined && episode !== undefined) {
          params.set('season', String(season));
          params.set('episode', String(episode));
        }

        const res = await fetch(`/api/introdb?${params.toString()}`, { signal: controller.signal });
        if (!res.ok) {
          if (isMounted) setSkipSegments(null);
          return;
        }
        if (isMounted) setSkipSegments(await res.json());
      } catch {
        // IntroDB is optional. Silently fall back to no skip segments.
        if (isMounted) setSkipSegments(null);
      }
    };
    fetchSegments();
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [tmdbId, season, episode, duration]);

  const normalizedSkipSegments = React.useMemo(() => {
    const result: NormalizedSkipSegment[] = [];
    if (!skipSegments) return result;

    const durationMs = Number.isFinite(duration) && duration > 0 ? duration * 1000 : null;
    const labels: Record<SkipSegmentType, string> = {
      intro: 'Skip Intro',
      recap: 'Skip Recap',
      credits: 'Skip Credits',
      preview: 'Skip Preview',
    };
    const toMs = (value: any) => {
      if (value === null || value === undefined || value === '') return null;
      const num = Number(value);
      return Number.isFinite(num) ? Math.round(num) : null;
    };

    (Object.keys(labels) as SkipSegmentType[]).forEach((type) => {
      const raw = skipSegments[type];
      const items = Array.isArray(raw) ? raw : raw ? [raw] : [];
      items.forEach((item: any, index: number) => {
        let start = toMs(item?.start_ms ?? item?.startMs ?? item?.start);
        let end = toMs(item?.end_ms ?? item?.endMs ?? item?.end);

        // Entries with neither bound are scene-cut-only markers, not skippable ranges.
        if (start === null && end === null) return;
        if (start === null) start = 0;
        if (end === null) {
          if (durationMs === null) return;
          end = durationMs - 1000;
        }
        if (start < 0 || end <= start + 500) return;
        if (durationMs !== null && end > durationMs - 1000) {
          end = Math.max(start + 500, durationMs - 1000);
        }
        if (end <= start + 500) return;

        result.push({
          id: `${type}:${index}:${start}:${end}`,
          type,
          label: labels[type],
          startMs: start,
          endMs: end,
        });
      });
    });

    return result;
  }, [skipSegments, duration]);

  const activeSegment = React.useMemo(() => {
    const currentMs = currentTime * 1000;
    return normalizedSkipSegments.find((seg) => currentMs >= seg.startMs && currentMs < seg.endMs) || null;
  }, [normalizedSkipSegments, currentTime]);

  // Auto-skip at most once per segment per playback of this title.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || skipSegmentsOption === 'Off') return;

    const jumpTo = (seconds: number) => {
      // Only seek if video has loaded metadata; otherwise the seek can blank the video.
      if (video.readyState < 2) return;
      const total = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : duration;
      const target = Math.max(0, Math.min(total || seconds, seconds));
      video.currentTime = target;
      setCurrentTime(target);
    };

    if (
      (skipSegmentsOption === 'Auto-Skip Intros (Real)' && activeSegment?.type === 'intro') ||
      (skipSegmentsOption === 'Auto-Skip Credits (Real)' && activeSegment?.type === 'credits')
    ) {
      if (!autoSkippedSegmentsRef.current.has(activeSegment.id)) {
        autoSkippedSegmentsRef.current.add(activeSegment.id);
        jumpTo(activeSegment.endMs / 1000);
      }
    }

    if (skipSegmentsOption === 'Auto-Skip Intros (10s)' && !legacyAutoSkipRef.current.intro && currentTime >= 0 && currentTime < 10) {
      legacyAutoSkipRef.current.intro = true;
      jumpTo(10);
    }
    if (skipSegmentsOption === 'Auto-Skip Outros (15s)' && !legacyAutoSkipRef.current.outro && duration > 0 && currentTime > duration - 15) {
      legacyAutoSkipRef.current.outro = true;
      jumpTo(duration);
    }
  }, [currentTime, skipSegmentsOption, activeSegment, duration]);
  
  const [downloads, setDownloads] = useState<any[]>([]);
  const [showDownloads, setShowDownloads] = useState(false);
  const logoCacheKey = `${season !== undefined ? 'tv' : 'movie'}-${tmdbId}`;
  const [tmdbLogoPath, setTmdbLogoPath] = useState<string | null>(() => readHeroLogoCache()[`${season !== undefined ? 'tv' : 'movie'}-${tmdbId}`] || null);
  useEffect(() => {
    setTmdbLogoPath(readHeroLogoCache()[logoCacheKey] || null);
  }, [logoCacheKey]);

  const propLogoUrl = resolvePlayerImage(logo, 'w500');
  const tmdbLogoUrl = resolvePlayerImage(tmdbLogoPath, 'original');
  const posterUrl = resolvePlayerImage(poster, 'w300') || resolvePlayerImage(backdrop, 'w1280');
  const displayLogoUrl = propLogoUrl || tmdbLogoUrl || posterUrl;
  const prefersReducedMotion = reducedMotion || (typeof document !== 'undefined' && document.documentElement.classList.contains('reduce-motion'));
  const popupTransition = prefersReducedMotion ? { duration: 0 } : { duration: 0.2, ease: 'easeOut' };
  const glassSurfaceStyle: React.CSSProperties = {
    backdropFilter: 'blur(20px) saturate(135%)',
    WebkitBackdropFilter: 'blur(20px) saturate(135%)',
    borderColor: 'color-mix(in srgb, var(--fluid-theme, #8B5CF6) 28%, rgba(255,255,255,0.10))',
    boxShadow: '0 24px 80px rgba(0,0,0,0.62), inset 0 1px 0 rgba(255,255,255,0.08)',
  };
  const playerOptionStyle = (selected: boolean): React.CSSProperties => ({
    background: selected
      ? 'color-mix(in srgb, var(--fluid-theme, #8B5CF6) 18%, rgba(255,255,255,0.03))'
      : 'rgba(255,255,255,0.025)',
    border: `1px solid ${selected ? 'color-mix(in srgb, var(--fluid-theme, #8B5CF6) 45%, transparent)' : 'rgba(255,255,255,0.05)'}`,
  });
  
  const [seasonEpisodes, setSeasonEpisodes] = useState<any[]>([]);
  const [showEpisodesModal, setShowEpisodesModal] = useState(false);
  const [selectedSeason, setSelectedSeason] = useState<number>(season || 1);
  const [showSeasons, setShowSeasons] = useState<any[]>([]);

  useEffect(() => {
    if (season) {
      setSelectedSeason(season);
    }
  }, [season]);

  const handleNextEpisode = useCallback(() => {
    if (!onEpisodeChange || !season || !episode) return;

    const hasNextInSeason = seasonEpisodes.some((ep: any) => ep.episode_number === episode + 1);
    if (hasNextInSeason || (seasonEpisodes.length > 0 && episode < seasonEpisodes.length)) {
      onEpisodeChange(season, episode + 1);
      return;
    }

    const nextSeason = showSeasons.find((s: any) => s.season_number === season + 1);
    if (nextSeason && Number(nextSeason.episode_count) > 0) {
      onEpisodeChange(nextSeason.season_number, 1);
    }
  }, [onEpisodeChange, season, episode, seasonEpisodes, showSeasons]);

  useEffect(() => {
    setSkipSegmentsOption(autoSkipIntro ? 'Auto-Skip Intros (Real)' : 'Off');
  }, [autoSkipIntro]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onEnded = () => {
      if (autoNextEpisode && season && episode) handleNextEpisode();
    };
    video.addEventListener('ended', onEnded);
    return () => video.removeEventListener('ended', onEnded);
  }, [autoNextEpisode, season, episode, handleNextEpisode]);

  useEffect(() => {
    if (season !== undefined && tmdbId) {
      tmdb.fetch(`/tv/${tmdbId}`).then((data) => {
        if (data && data.seasons) {
          setShowSeasons(data.seasons.filter((s: any) => s.season_number > 0));
        }
      });
    }
  }, [tmdbId, season]);

  useEffect(() => {
    if (selectedSeason && tmdbId) {
      tmdb.fetch(`/tv/${tmdbId}/season/${selectedSeason}`).then((data) => {
        if (data && data.episodes) {
          setSeasonEpisodes(data.episodes);
        }
      });
    } else {
      setSeasonEpisodes([]);
    }
  }, [tmdbId, selectedSeason]);
  const backdropUrlFromProp = backdrop ? (backdrop.startsWith('/') ? tmdb.getImage(backdrop, 'w1280') : backdrop) : null;
  const [backdropUrl, setBackdropUrl] = useState<string | null>(backdropUrlFromProp);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (backdrop) {
      setBackdropUrl(backdrop.startsWith('/') ? tmdb.getImage(backdrop, 'w1280') : backdrop);
    }
  }, [backdrop]);
  
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPosition, setHoverPosition] = useState<number>(0);
  
  const [isBuffering, setIsBuffering] = useState(false);
  const [activeSource, setActiveSource] = useState<any | null>(null);
  const lastServerKey = `flixora-last-server:${tmdbId}:${season ?? 'movie'}:${episode ?? 0}`;
  const preferredServerUrlRef = useRef<string>(
    typeof window === 'undefined' ? '' : localStorage.getItem(`flixora-last-server:${tmdbId}`) || ''
  );
  const queueRef = useRef<any[]>([]);
  const lastSkippedUrlRef = useRef<string | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [hasLoadedVideo, setHasLoadedVideo] = useState(false);

  // Settings Panel States
  const [showSettings, setShowSettings] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState<'main' | 'quality' | 'source' | 'subtitles' | 'video' | 'playback_speed' | 'skip_segments' | 'watch_party' | 'downloads'>('main');
  const [qualityOption, setQualityOption] = useState(() => preferredQuality === 'Auto' ? 'Auto' : preferredQuality);
  const [subtitlesOption, setSubtitlesOption] = useState('Off');
  const defaultSubtitleKeyRef = useRef('');

  useEffect(() => {
    if (!subtitlesEnabled || subtitleLanguage === 'Off' || playerSubs.length === 0) return;
    const key = `${tmdbId}:${season ?? 0}:${episode ?? 0}:${subtitleLanguage}`;
    if (defaultSubtitleKeyRef.current === key) return;
    defaultSubtitleKeyRef.current = key;

    const wanted = subtitleLanguage.toLowerCase();
    const match = playerSubs.find((s: any) => s.label?.toLowerCase().includes(wanted))
      || (subtitleLanguage === 'English' ? playerSubs.find((s: any) => /eng/i.test(s.label)) : null)
      || playerSubs[0];
    if (match) setSubtitlesOption(match.label);
  }, [playerSubs, subtitlesEnabled, subtitleLanguage, tmdbId, season, episode]);

  const [videoRatio, setVideoRatio] = useState<'Auto' | '16:9' | '4:3' | '21:9' | '1:1' | 'Cover'>('Auto');
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [speedBoostOnHold, setSpeedBoostOnHold] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const isMobileFullscreen = isFullscreen && (
    typeof window !== 'undefined' && (
      window.innerWidth < 1024 || 
      window.innerHeight < 600 || 
      window.matchMedia("(any-pointer: coarse)").matches
    )
  );
  
  // Watch Party States
  const [watchPartyActive, setWatchPartyActive] = useState(false);
  const [watchPartyCode, setWatchPartyCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [partyMembers, setPartyMembers] = useState<string[]>(['You (Host)']);

  // Hold gesture states for Speed Boost
  const holdTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const touchStartTimeRef = useRef<number | null>(null);
  const lastTouchTimeRef = useRef<number>(0);
  const [isHoldingSpeedBoost, setIsHoldingSpeedBoost] = useState(false);

  const [checkingSourceIdx, setCheckingSourceIdx] = useState<number | null>(null);
  const [sourceErrorIdx, setSourceErrorIdx] = useState<number | null>(null);

  const pingSource = async (src: any, index: number) => {
    setCheckingSourceIdx(index);
    setSourceErrorIdx(null);
    try {
       // Perform a HEAD request to quickly check source availability
       const res = await fetch(src.url, { method: 'HEAD', mode: 'no-cors' });
       // Assuming no-cors is opaque or successful requests pass
       setActiveSource(src);
       lastSkippedUrlRef.current = null;
       setLoadedUrl(null);
       setIsBuffering(true);
       setActiveSettingsTab('main');
    } catch (e) {
       // If fetch throws, the source is completely unreachable. 
       // Often CORS will throw, but user requested explicit ping check.
       setSourceErrorIdx(index);
       setTimeout(() => setSourceErrorIdx(null), 3000);
    } finally {
       setCheckingSourceIdx(null);
    }
  };

  const handleMobileTap = () => {
    if (showSettings) {
      setShowSettings(false);
      setActiveSettingsTab('main');
      return;
    }
    if (showMobileVolume) {
      setShowMobileVolume(false);
      return;
    }
    setShowControls(prev => !prev);
  };

  const handleHoldStart = (e: React.MouseEvent | React.TouchEvent) => {
    if (e.type.startsWith('touch')) {
      touchStartTimeRef.current = Date.now();
    }
    if (!speedBoostOnHold || !hasLoadedVideo || !videoRef.current || videoRef.current.paused) return;
    if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
    holdTimeoutRef.current = setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.playbackRate = 2.0;
        setIsHoldingSpeedBoost(true);
      }
    }, 280);
  };

  const handleHoldEnd = (e?: React.MouseEvent | React.TouchEvent) => {
    if (holdTimeoutRef.current) {
      clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }

    if (touchStartTimeRef.current) {
      const touchDuration = Date.now() - touchStartTimeRef.current;
      touchStartTimeRef.current = null;
      lastTouchTimeRef.current = Date.now();
      if (touchDuration < 280) {
        handleMobileTap();
        return;
      }
    }

    if (isHoldingSpeedBoost) {
      if (videoRef.current) {
        videoRef.current.playbackRate = playbackSpeed;
      }
      setIsHoldingSpeedBoost(false);
    }
  };

  const isLoadingShow = (((sources?.length ?? 0) === 0) || isBuffering) && !playbackError;

  // Reset playback/queue state on content changes
  useEffect(() => {
    setPlaybackError(null);
    setActiveSource(null);
    queueRef.current = [];
    lastSkippedUrlRef.current = null;
    setLoadedUrl(null);
    setHasLoadedVideo(false);
    setCurrentTime(0);
    setDuration(0);
    setSkipSegments(null);
    autoSkippedSegmentsRef.current = new Set();
    legacyAutoSkipRef.current = { intro: false, outro: false };
    if (videoRef.current) {
      try {
        videoRef.current.pause();
        videoRef.current.src = "";
        videoRef.current.load();
      } catch (err) {
        console.error("Error resetting video element src:", err);
      }
    }
  }, [tmdbId, season, episode]);

  useEffect(() => {
    preferredServerUrlRef.current = localStorage.getItem(lastServerKey) || '';
  }, [lastServerKey, prioritizeLastServer]);

  useEffect(() => {
    if (activeSource?.url && prioritizeLastServer) {
      localStorage.setItem(lastServerKey, activeSource.url);
    }
  }, [activeSource?.url, lastServerKey, prioritizeLastServer]);

  // Synchronize sources as they stream in
  useEffect(() => {
    if (!sources || sources.length === 0) return;

    // Filter out sources that are already queued or being played
    const listToQueue = sources.filter(src => {
      const isCurrentlyActive = activeSource?.url === src.url;
      const isAlreadyQueued = queueRef.current.some(q => q.url === src.url);
      const isAdSource = disableAdvertisements && Boolean(src.isAd || src.type === 'ad' || src.category === 'ads');
      return !isCurrentlyActive && !isAlreadyQueued && !isAdSource;
    });

    if (listToQueue.length > 0) {
      if (!activeSource) {
        const remembered = prioritizeLastServer
          ? listToQueue.find((src) => src.url === preferredServerUrlRef.current)
          : undefined;
        const first = remembered || listToQueue.shift();
        if (remembered) {
          queueRef.current = queueRef.current.filter((q) => q.url !== remembered.url);
        }
        setActiveSource(first);
      }
      queueRef.current.push(...listToQueue);
    }
  }, [sources, activeSource, prioritizeLastServer, disableAdvertisements]);

  // Synchronize dynamic subtitle selection on the video's textTracks
  useEffect(() => {
    if (!videoRef.current) return;
    const tracks = videoRef.current.textTracks;

    for (let i = 0; i < tracks.length; i++) {
        const track = tracks[i];
        if (track.label === subtitlesOption) {
            track.mode = 'hidden';
        } else {
            track.mode = 'disabled';
        }
    }
  }, [subtitlesOption, subtitles, hasLoadedVideo]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    const onTimeUpdate = () => {
      const time = v.currentTime;
      const adjustedTime = time - subDelayRef.current;
      if (subtitlesOption !== 'Off') {
         const tracks = v.textTracks;
         let foundActive = false;
         for (let i = 0; i < tracks.length; i++) {
             const track = tracks[i];
             if (track.label === subtitlesOption && track.cues) {
                 const active: any[] = [];
                 const cues = track.cues;
                 for (let j = 0; j < cues.length; j++) {
                     const cue = cues[j] as any;
                     const cStartTime = cue.startTime;
                     const cEndTime = cue.endTime;
                     if (adjustedTime >= cStartTime && adjustedTime <= cEndTime) {
                         active.push(cue);
                     }
                 }
                 setCurrentCues(active);
                 foundActive = true;
                 break;
             }
         }
         if (!foundActive) setCurrentCues([]);
      } else {
         setCurrentCues([]);
      }
    };
    v.addEventListener('timeupdate', onTimeUpdate);
    return () => {
      v.removeEventListener('timeupdate', onTimeUpdate);
    };
  }, [subtitlesOption]);

  const activeSourceUrl = activeSource?.url;

  const getFontFamily = (style: string) => {
    switch (style) {
      case 'Serif': return 'Georgia, serif';
      case 'Mono': return '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
      case 'Cursive': return 'cursive';
      default: return '"Inter", ui-sans-serif, system-ui, sans-serif';
    }
  };

  // Ref-based callback to avoid stale closures in event listeners
  const playNextSourceRef = useRef<() => void>();
  playNextSourceRef.current = () => {
    if (!activeSourceUrl) return;
    if (lastSkippedUrlRef.current === activeSourceUrl) {
      console.log("Already skipped / handling error for this source URL:", activeSourceUrl);
      return;
    }
    lastSkippedUrlRef.current = activeSourceUrl;

    if (queueRef.current.length > 0) {
      const next = queueRef.current.shift();
      console.log("Playing next source from queue:", next);
      setActiveSource(next);
    } else if (!loading) {
      console.error("All available sources failed.");
      setPlaybackError("All available stream sources failed to play. (The stream might be dead or offline).");
      setIsBuffering(false);
      setIsPlaying(false);
      setHasLoadedVideo(false);
    } else {
      console.log("Active source failed, but still loading more sources from stream...");
      setActiveSource(null);
      setIsBuffering(true);
    }
  };

  // Restart playback from the first discovered source after a total failure.
  // Clearing loadedUrl is required so the HLS/media effect re-attaches even if
  // the retry picks the exact same URL that failed.
  const retryPlayback = () => {
    // If discovery itself failed, re-run the stream API (handles transient 429/500).
    if (error) {
      setPlaybackError(null);
      retryStream?.();
      return;
    }
    if (!sources || sources.length === 0) return;
    const playable = sources.filter(
      (src) => !disableAdvertisements || !(src.isAd || src.type === 'ad' || src.category === 'ads')
    );
    if (playable.length === 0) return;
    setPlaybackError(null);
    lastSkippedUrlRef.current = null;
    queueRef.current = playable.slice(1);
    setLoadedUrl(null);
    setHasLoadedVideo(false);
    setIsBuffering(true);
    setIsPlaying(false);
    setActiveSource(playable[0]);
  };

  const handleMouseMoveRef = useRef<() => void>();
  handleMouseMoveRef.current = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused && !showDownloads) {
        setShowControls(false);
      }
    }, 3000);
  };

  useEffect(() => {
    const type = season !== undefined ? 'tv' : 'movie';
    
    // Fetch details for backdrop & metadata
    if (season !== undefined && episode !== undefined) {
      let showRating = "";
      tmdb.fetch(`/tv/${tmdbId}`)
        .then(showData => {
          if (showData) {
            if (showData.name) setResolvedTitle(showData.name);
            if (showData.backdrop_path) {
              setBackdropUrl(tmdb.getImage(showData.backdrop_path, 'w1280'));
            }
            if (showData.vote_average) {
              showRating = Number(showData.vote_average).toFixed(1);
            }
          }
          return tmdb.fetch(`/tv/${tmdbId}/season/${season}/episode/${episode}`);
        })
        .then(epData => {
          if (epData) {
            const year = epData.air_date ? new Date(epData.air_date).getFullYear().toString() : "";
            const duration = epData.runtime ? `${epData.runtime}m` : "";
            const rating = epData.vote_average && epData.vote_average > 0 ? Number(epData.vote_average).toFixed(1) : showRating;
            const description = epData.overview || "";
            if (epData.name) setResolvedTitle(epData.name);
            setLocalMeta({ year, duration, rating, description });
          }
        })
        .catch(console.error);
    } else {
      tmdb.fetch(`/movie/${tmdbId}`)
        .then(data => {
          if (data) {
            if (data.title) setResolvedTitle(data.title);
            if (data.backdrop_path) {
              setBackdropUrl(tmdb.getImage(data.backdrop_path, 'w1280'));
            }
            const year = data.release_date ? new Date(data.release_date).getFullYear().toString() : "";
            const duration = data.runtime ? `${Math.floor(data.runtime / 60)}h ${data.runtime % 60}m` : "";
            const rating = data.vote_average ? Number(data.vote_average).toFixed(1) : "";
            const description = data.overview || "";
            setLocalMeta({ year, duration, rating, description });
          }
        })
        .catch(console.error);
    }

    // Reuse the Hero session logo cache when possible, then refresh it.
    tmdb.fetch(`/${type}/${tmdbId}/images`, { include_image_language: 'en,null,hi,ta,te,ml,kn,ko,ja,zh,es,fr,de,it,pt,ru' })
    .then(data => {
      if (data && data.logos && data.logos.length > 0) {
        const enLogo = data.logos.find((l: any) => l.iso_639_1 === 'en');
        const logo = enLogo || data.logos[0];
        if (logo?.file_path) {
          rememberHeroLogo(`${type}-${tmdbId}`, logo.file_path);
          setTmdbLogoPath(logo.file_path);
        }
      }
    })
    .catch(() => {
      // Logos are cosmetic; title text remains as the fallback.
    });
  }, [tmdbId, season, episode]);

  useEffect(() => {
    setDownloads([]);
    const downloadsUrl = getDownloadsUrl(tmdbId, season, episode);
      
    fetch(withFebboxToken(downloadsUrl))
      .then(res => res.json())
      .then(data => {
         if (Array.isArray(data)) setDownloads(data);
         else if (data && data.downloads) setDownloads(data.downloads);
         else if (data && Array.isArray(data.items)) setDownloads(data.items);
      })
      .catch(console.error);
  }, [tmdbId, season, episode]);
  
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!videoRef.current) return;
    if (!activeSourceUrl) return;
    if (loadedUrl === activeSourceUrl) return;

    setLoadedUrl(activeSourceUrl);

    // Reset settings for the new source, keeping the user's preferred quality
    setAvailableQualities(['Auto']);
    setQualityOption(preferredQuality === 'Auto' ? 'Auto' : preferredQuality);

    if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
    }

    const onPlayFailed = (err: any) => {
      console.log("Play failed / Autoplay blocked:", err);
    };

    if (isMp4(activeSourceUrl)) {
      videoRef.current.src = activeSourceUrl;
      videoRef.current.play().catch(onPlayFailed);
    } else if (videoRef.current.canPlayType('application/vnd.apple.mpegurl')) {
      videoRef.current.src = activeSourceUrl;
      videoRef.current.play().catch(onPlayFailed);
    } else if (Hls.isSupported()) {
      const hls = new Hls({ maxMaxBufferLength: 30 });
      hls.loadSource(activeSourceUrl);
      hls.attachMedia(videoRef.current);

      const updateLevels = () => {
        if (!hls.levels || hls.levels.length === 0) return;
        const levels = hls.levels.map((l: any) => l.height ? `${l.height}p` : null).filter(Boolean);
        const uniqueQualities = ['Auto', ...Array.from(new Set(levels))].reverse();
        setAvailableQualities(uniqueQualities as string[]);
        if (preferredQuality !== 'Auto' && uniqueQualities.includes(preferredQuality)) {
          setQualityOption(preferredQuality);
        }
      };

      hls.on(Hls.Events.MANIFEST_PARSED, (event, data) => {
        updateLevels();
        videoRef.current?.play().catch(onPlayFailed);
      });

      hls.on(Hls.Events.LEVEL_LOADED, () => {
        updateLevels();
      });

      hls.on(Hls.Events.LEVEL_SWITCHED, (event, data) => {
        const levelIndex = data.level;
        const level = hls.levels[levelIndex];
        if (level && level.height) {
          setQualityOption(prev => {
            if (hls.loadLevel === -1) {
              return `Auto (${level.height}p)`;
            }
            return `${level.height}p`;
          });
        }
      });

      let hlsNetworkRetryCount = 0;
      hls.on(Hls.Events.ERROR, (event, data) => {
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              if (hlsNetworkRetryCount < 3) {
                hlsNetworkRetryCount++;
                console.log(`fatal Hls network error, recovering (attempt ${hlsNetworkRetryCount}/3)...`);
                hls.startLoad();
              } else {
                console.error("fatal Hls network error, max retries reached. Falling back...");
                playNextSourceRef.current?.();
              }
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              console.log("fatal Hls media error, recovering...");
              hls.recoverMediaError();
              break;
            default:
              console.error("unrecoverable Hls error, falling back...");
              playNextSourceRef.current?.();
              break;
          }
        }
      });
      hlsRef.current = hls;
    } else {
      videoRef.current.src = activeSourceUrl;
      videoRef.current.play().catch(onPlayFailed);
    }

    return () => {
      if (hlsRef.current) {
         hlsRef.current.destroy();
         hlsRef.current = null;
      }
    };
  }, [activeSourceUrl, loadedUrl, preferredQuality]);

  useEffect(() => {
    const hls = hlsRef.current;
    if (!hls) return;
    if (qualityOption === 'Auto' || qualityOption.startsWith('Auto')) {
      hls.loadLevel = -1;
      hls.currentLevel = -1;
    } else {
      const targetHeight = parseInt(qualityOption);
      if (!isNaN(targetHeight)) {
        const levelIdx = hls.levels.findIndex((lvl: any) => lvl.height === targetHeight);
        if (levelIdx !== -1) {
          hls.loadLevel = levelIdx;
          hls.currentLevel = levelIdx;
        }
      }
    }
  }, [qualityOption]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    const onTimeUpdate = () => {
      setCurrentTime(v.currentTime);
      if (v.currentTime > 0) {
        setHasLoadedVideo(true);
      }
      if (v.duration && !isNaN(v.duration) && v.duration > 0) {
        setDuration(v.duration);
      }
    };
    const onDurationChange = () => {
      if (v.duration && !isNaN(v.duration) && v.duration > 0) {
        setDuration(v.duration);
      }
    };
    const onLoadedMetadata = () => {
      if (v.duration && !isNaN(v.duration) && v.duration > 0) {
        setDuration(v.duration);
      }
      if (v.videoHeight) {
        setQualityOption(prev => {
          if (prev === 'Auto' || prev.startsWith('Auto')) {
            return `Auto (${v.videoHeight}p)`;
          }
          return prev;
        });
        if (!hlsRef.current || !hlsRef.current.levels || hlsRef.current.levels.length === 0) {
          setAvailableQualities([`Auto (${v.videoHeight}p)`, `${v.videoHeight}p`]);
        }
      }
    };
    const onResize = () => {
      if (v.videoHeight) {
        setQualityOption(prev => {
          if (prev === 'Auto' || prev.startsWith('Auto')) {
            return `Auto (${v.videoHeight}p)`;
          }
          return prev;
        });
        if (!hlsRef.current || !hlsRef.current.levels || hlsRef.current.levels.length === 0) {
          setAvailableQualities([`Auto (${v.videoHeight}p)`, `${v.videoHeight}p`]);
        }
      }
    };
    const onPlay = () => {
      setIsPlaying(true);
      if (v.readyState < 3) {
        setIsBuffering(true);
      } else {
        setIsBuffering(false);
      }
      setHasLoadedVideo(true);
    };
    const onPause = () => {
      setIsPlaying(false);
      setIsBuffering(false);
    };
    const onVolumeChange = () => {
      setVolume(v.volume);
      setIsMuted(v.muted);
    };
    const onWaiting = () => {
      if (!v.paused) {
        setIsBuffering(true);
      }
    };
    const onPlaying = () => {
      setIsBuffering(false);
      setIsPlaying(true);
      setHasLoadedVideo(true);
    };
    const onSeeking = () => {
      if (!v.paused) {
        setIsBuffering(true);
      }
    };
    const onSeeked = () => {
      setIsBuffering(false);
    };
    const onCanPlay = () => {
      setIsBuffering(false);
      setHasLoadedVideo(true);
    };
    const onLoadStart = () => {
      if (!v.paused) {
        setIsBuffering(true);
      }
    };
    const onLoadedData = () => {
      setIsBuffering(false);
      setHasLoadedVideo(true);
    };
    const onError = (e: any) => {
      const err = v.error;
      console.error("Native video error fired:", err);
      if (!err) {
        // If there's no actual error object, it's a transient browser recycling event. Ignore.
        return;
      }
      if (err.code === 1) {
        // Aborted by src switch (e.g. loading another quality or source). Ignore.
        return;
      }
      playNextSourceRef.current?.();
    };

    v.addEventListener('timeupdate', onTimeUpdate);
    v.addEventListener('durationchange', onDurationChange);
    v.addEventListener('loadedmetadata', onLoadedMetadata);
    v.addEventListener('resize', onResize);
    v.addEventListener('play', onPlay);
    v.addEventListener('pause', onPause);
    v.addEventListener('volumechange', onVolumeChange);
    v.addEventListener('waiting', onWaiting);
    v.addEventListener('playing', onPlaying);
    v.addEventListener('seeking', onSeeking);
    v.addEventListener('seeked', onSeeked);
    v.addEventListener('canplay', onCanPlay);
    v.addEventListener('loadstart', onLoadStart);
    v.addEventListener('loadeddata', onLoadedData);
    v.addEventListener('error', onError);

    return () => {
      v.removeEventListener('timeupdate', onTimeUpdate);
      v.removeEventListener('durationchange', onDurationChange);
      v.removeEventListener('loadedmetadata', onLoadedMetadata);
      v.removeEventListener('resize', onResize);
      v.removeEventListener('play', onPlay);
      v.removeEventListener('pause', onPause);
      v.removeEventListener('volumechange', onVolumeChange);
      v.removeEventListener('waiting', onWaiting);
      v.removeEventListener('playing', onPlaying);
      v.removeEventListener('seeking', onSeeking);
      v.removeEventListener('seeked', onSeeked);
      v.removeEventListener('canplay', onCanPlay);
      v.removeEventListener('loadstart', onLoadStart);
      v.removeEventListener('loadeddata', onLoadedData);
      v.removeEventListener('error', onError);
    };
  }, []);

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) videoRef.current.pause();
      else videoRef.current.play();
    }
  };

  const skip = (delta: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(delta)) return;
    // Prefer the live media duration; the state copy can still be 0 during loading.
    const mediaDuration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : duration;
    const target = Math.max(0, Math.min(mediaDuration || 0, video.currentTime + delta));
    video.currentTime = target;
    setCurrentTime(target);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (videoRef.current && Number.isFinite(time)) {
      const mediaDuration = Number.isFinite(videoRef.current.duration) && videoRef.current.duration > 0 ? videoRef.current.duration : duration;
      const target = Math.max(0, Math.min(mediaDuration || time, time));
      videoRef.current.currentTime = target;
      setCurrentTime(target);
    }
  };

  const handleProgressMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const pct = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setHoverPosition(pct);
    if (duration) {
      setHoverTime((pct / 100) * duration);
    }
  };

  const handleProgressMouseLeave = () => {
    setHoverTime(null);
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
    }
  };

  const handleVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const vol = parseFloat(e.target.value);
    if (videoRef.current) {
      videoRef.current.volume = vol;
      if (vol > 0 && isMuted) {
        videoRef.current.muted = false;
      }
    }
  };

  const handleVideoClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (Date.now() - lastTouchTimeRef.current < 500) {
      return;
    }

    const isTouch = window.matchMedia("(any-pointer: coarse)").matches;
    const isSmallMedia = window.innerWidth < 1024;
    const isTv = /smart-tv|smarttv|googletv|appletv|hbbtv|pstv|webos|tizen|netcast|viera|sharp-tv/i.test(navigator.userAgent);
    const isMobileTvTablet = isTouch || isSmallMedia || isTv;

    if (isMobileTvTablet) {
      handleMobileTap();
      return;
    }

    if (showSettings) {
      setShowSettings(false);
      setActiveSettingsTab('main');
      return;
    }
    if (showMobileVolume) {
      setShowMobileVolume(false);
      return;
    }
    togglePlay();
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().then(() => {
        const orientation = (screen as any).orientation;
        if (orientation && typeof orientation.lock === 'function') {
          orientation.lock('landscape').catch((err: any) => {
            console.warn('Orientation lock failed:', err);
          });
        }
      }).catch(()=>{});
    } else {
      const orientation = (screen as any).orientation;
      if (orientation && typeof orientation.unlock === 'function') {
        try {
          orientation.unlock();
        } catch (err) {}
      }
      document.exitFullscreen().catch(()=>{});
    }
  };

  const togglePip = () => {
    if (document.pictureInPictureElement) {
      document.exitPictureInPicture().catch(()=>{});
    } else if (videoRef.current && videoRef.current !== document.pictureInPictureElement) {
      videoRef.current.requestPictureInPicture().catch(()=>{});
    }
  };

  const handleCast = () => {
    if (videoRef.current) {
      const video = videoRef.current as any;
      if (video.remote && video.remote.state !== 'disconnected') {
        video.remote.prompt().catch(console.error);
      } else if (video.webkitShowPlaybackTargetPicker) {
        video.webkitShowPlaybackTargetPicker();
      }
    }
  };

  const handleMouseMove = () => {
    handleMouseMoveRef.current?.();
  };

  useEffect(() => {
    if (hasLoadedVideo) {
      setShowControls(true);
      if (videoRef.current && videoRef.current.paused) {
        videoRef.current.play().catch(err => console.log("Autoplay play() triggered on loaded:", err));
      }
    }
  }, [hasLoadedVideo]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore when user is actively typing in inputs
      const activeEl = document.activeElement;
      if (activeEl && (
        activeEl.tagName === 'INPUT' || 
        activeEl.tagName === 'TEXTAREA' || 
        (activeEl as HTMLElement).isContentEditable
      )) {
        return;
      }

      const v = videoRef.current;
      if (!v) return;

      switch (e.key.toLowerCase()) {
        case ' ': {
          e.preventDefault();
          if (v.paused) {
            v.play().catch(console.error);
          } else {
            v.pause();
          }
          handleMouseMove();
          break;
        }
        case 'm': {
          e.preventDefault();
          v.muted = !v.muted;
          handleMouseMove();
          break;
        }
        case 'f': {
          e.preventDefault();
          toggleFullscreen();
          handleMouseMove();
          break;
        }
        case 'arrowup': {
          e.preventDefault();
          const targetVolume = Math.min(1, v.volume + 0.1);
          v.volume = targetVolume;
          if (v.muted) {
            v.muted = false;
          }
          handleMouseMove();
          break;
        }
        case 'arrowdown': {
          e.preventDefault();
          const targetVolume = Math.max(0, v.volume - 0.1);
          v.volume = targetVolume;
          handleMouseMove();
          break;
        }
        case 'arrowleft': {
          e.preventDefault();
          skip(-seekSeconds);
          handleMouseMove();
          break;
        }
        case 'arrowright': {
          e.preventDefault();
          skip(seekSeconds);
          handleMouseMove();
          break;
        }
        default:
          break;
      }
    };

    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
      if (!document.fullscreenElement) {
        const orientation = (screen as any).orientation;
        if (orientation && typeof orientation.unlock === 'function') {
          try {
            orientation.unlock();
          } catch (err) {}
        }
      }
    };

    setIsFullscreen(!!document.fullscreenElement);
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [seekSeconds]);

  return (
    <div 
      className={`w-full h-full bg-[#050506] relative overflow-hidden group select-none font-sans flex items-center justify-center ${(showControls || showSettings) ? "" : "cursor-none"}`}
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => {
         if (isPlaying && !showDownloads && !showSettings) setShowControls(false);
      }}
    >
      <style dangerouslySetInnerHTML={{__html: `
        video::cue {
          background-color: ${subBgColor};
          color: ${subColor};
          font-size: ${subTextSize}%;
          font-family: ${subTextStyle === 'Cinema' ? 'Georgia, serif' : '"Inter", "Helvetica Neue", Helvetica, sans-serif'};
          font-weight: ${subBold ? '700' : '500'};
          text-shadow: ${subShadow === 'Shadow' ? (subBgColor === 'transparent' ? '1px 1px 4px black, 0 0 4px black' : '1px 1px 2px black') : 'none'};
          ${subBgColor !== 'transparent' ? 'border-radius: 4px; padding: 4px 8px;' : ''}
        }
        video::-webkit-media-text-track-display {
           transform: translateY(${subPosition === 'Middle' ? '-8vh' : '0'});
        }
      `}} />
      <video 
        ref={videoRef}
        playsInline 
        crossOrigin="anonymous"
        style={{
          filter: `brightness(${videoBrightness}%) contrast(${videoContrast}%) saturate(${videoSaturation}%)`,
          width: (videoRatio === 'Auto' || videoRatio === 'Cover') ? '100%' : '100%',
          height: (videoRatio === 'Auto' || videoRatio === 'Cover') ? '100%' : 'auto',
          maxWidth: '100%',
          maxHeight: '100%',
          objectFit: videoRatio === 'Cover' ? 'cover' : videoRatio === 'Auto' ? 'contain' : 'fill',
          aspectRatio: (videoRatio !== 'Auto' && videoRatio !== 'Cover') ? videoRatio.replace(':', '/') : 'auto'
        }}
        className="transition-all duration-300"
        autoPlay
        webkit-playsinline="true"
        onClick={handleVideoClick}
        onMouseDown={handleHoldStart}
        onMouseUp={handleHoldEnd}
        onMouseLeave={handleHoldEnd}
        onTouchStart={handleHoldStart}
        onTouchEnd={handleHoldEnd}
      >
        {playerSubs && playerSubs.map((sub: any, idx: number) => (
          <track 
            key={`${sub.label}-${sub.file || idx}`} 
            kind="subtitles" 
            label={sub.label} 
            src={sub.file} 
            srcLang={sub.language || sub.lang || 'und'}
            default={subtitlesOption === sub.label}
          />
        ))}
      </video>

      {/* CUSTOM SUBTITLE OVERLAY */}
      {subtitlesOption !== 'Off' && currentCues.length > 0 && (
         <div 
           className={`absolute inset-0 pointer-events-none flex flex-col items-center z-[55] overflow-hidden justify-end`}
           style={{
              paddingBottom: (subVerticalPosition === 'Very Bottom') ? '4px' : (subVerticalPosition === 'Bottom' || subPosition === 'Bottom') ? '16px' : '90px',
              opacity: subTransparency / 100
           }}
         >
           <div className="flex flex-col items-center gap-1 transition-transform">
             {currentCues.map((cue: any, idx: number) => {
               // Fix capitalization
               let text = cue.text || '';
               if (subFixCap) {
                  text = text.toLowerCase().replace(/\b\w/g, (c: string) => c.toUpperCase());
               }
               
               // Apply Text Style (Outline, Drop Shadow, Raised, Depressed)
               let shadowStyles = 'none';
               if (subShadow === 'Shadow') shadowStyles = '3px 3px 6px rgba(0,0,0,0.9), 1px 1px 2px rgba(0,0,0,0.9), 0px 0px 10px rgba(0,0,0,0.5)';
               else if (subShadow === 'Outline') shadowStyles = '-2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 0 #000, -2px 0 0 #000, 2px 0px 0 #000, 0 -2px 0 #000, 0 2px 0 #000';
               else if (subShadow === 'Glow') shadowStyles = '0 0 10px rgba(255,255,255,0.9), 0 0 18px rgba(255,255,255,0.6)';
               
               // Adjust Font Size
               let baseFontSize = subTextSizePreset === 'Small' ? '1.6vw' : subTextSizePreset === 'Large' ? '2.8vw' : '2.2vw';
               let minFontSize = subTextSizePreset === 'Small' ? 14 : subTextSizePreset === 'Large' ? 22 : 18;
               
               const finalFontSize = `calc(max(${baseFontSize}, ${minFontSize}px) * ${subTextSize / 100})`;
               
               let finalBg = subBgColor;
               if (subBgOpacity === 0) {
                 finalBg = 'transparent';
               } else if (subBgColor.startsWith('rgba(')) {
                  finalBg = subBgColor.replace(/rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)/, `rgba($1,$2,$3,${subBgOpacity / 100})`);
               } else if (subBgColor.startsWith('rgb(')) {
                  finalBg = subBgColor.replace('rgb', 'rgba').replace(')', `, ${subBgOpacity / 100})`);
               } else if (subBgColor.startsWith('#')) {
                  // Fallback for hex if picking custom color
                  if (subBgColor.length === 7) {
                     const alphaHex = Math.round((subBgOpacity / 100) * 255).toString(16).padStart(2, '0');
                     finalBg = `${subBgColor}${alphaHex}`;
                  }
               }
               
               return (
                 <div 
                   key={idx}
                   className="text-center mx-4 transition-all"
                   dangerouslySetInnerHTML={{ __html: text.replace(/\n/g, '<br/>') }}
                   style={{
                      fontFamily: getFontFamily(subTextStyle),
                      fontWeight: subBold ? 700 : 600,
                      color: subColor,
                      fontSize: finalFontSize,
                      lineHeight: '1.25',
                      textShadow: shadowStyles || 'none',
                      backgroundColor: subBgColor === 'transparent' ? 'transparent' : finalBg,
                      borderRadius: subBgColor !== 'transparent' ? '4px' : '0',
                      padding: subBgColor !== 'transparent' ? '4px 10px' : '0',
                      backdropFilter: subBgBlur && subBgColor !== 'transparent' ? `blur(${subBgBlurIntensity * 0.12}px)` : 'none',
                      WebkitBackdropFilter: subBgBlur && subBgColor !== 'transparent' ? `blur(${subBgBlurIntensity * 0.12}px)` : 'none',
                   }}
                 />
               );
             })}
           </div>
         </div>
      )}

      <AnimatePresence>
        {!hasLoadedVideo && !error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.55, ease: "easeOut" }}
            className="player-loading absolute inset-0 flex flex-col items-center justify-center z-[60] overflow-hidden"
            style={{
              background: 'radial-gradient(85% 65% at 50% 42%, rgba(10,10,14,0.35), rgba(3,3,5,0.82) 78%)',
            }}
          >
            <div
              className="absolute inset-0 pointer-events-none"
              style={{ background: 'radial-gradient(55% 45% at 50% 45%, color-mix(in srgb, var(--fluid-theme, #8B5CF6) 20%, transparent), transparent 75%)' }}
            />

            <div className="relative z-10 flex flex-col items-center justify-center text-center px-6 max-w-xl">
              <span className="text-white/45 text-[10px] md:text-xs font-semibold tracking-[0.25em] mb-5 uppercase drop-shadow-md font-sans">
                NOW PLAYING
              </span>

              <div className={`${(season !== undefined && episode !== undefined) ? 'mb-2' : 'mb-10'} max-h-24 md:max-h-32 flex items-center justify-center`}>
                {displayLogoUrl ? (
                  <motion.img
                    key={displayLogoUrl}
                    src={displayLogoUrl}
                    alt={displayTitle}
                    initial={prefersReducedMotion ? false : { opacity: 0.72, scale: 0.96 }}
                    animate={prefersReducedMotion
                      ? { opacity: 1, scale: 1 }
                      : { opacity: [0.72, 1, 0.72], scale: [0.96, 1.03, 0.96] }}
                    transition={prefersReducedMotion
                      ? { duration: 0 }
                      : { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                    className={`object-contain drop-shadow-[0_6px_28px_rgba(0,0,0,0.9)] brightness-110 ${posterUrl && !propLogoUrl && !tmdbLogoUrl ? 'max-h-20 md:max-h-28 rounded-xl' : 'max-h-16 md:max-h-24'}`}
                  />
                ) : (
                  <motion.h1
                    initial={prefersReducedMotion ? false : { opacity: 0.72, scale: 0.98 }}
                    animate={prefersReducedMotion
                      ? { opacity: 1, scale: 1 }
                      : { opacity: [0.72, 1, 0.72], scale: [0.98, 1.02, 0.98] }}
                    transition={prefersReducedMotion
                      ? { duration: 0 }
                      : { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                    className="text-white text-2xl md:text-4xl font-semibold tracking-wide drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)] truncate max-w-full font-sans"
                  >
                    {displayTitle}
                  </motion.h1>
                )}
              </div>
              {season !== undefined && episode !== undefined && (
                <div className="text-white/65 text-xs md:text-sm font-bold tracking-[0.22em] mb-10 font-sans uppercase liquid-glass-pill px-4 py-1.5 rounded-full">
                   S{season} · E{episode}
                </div>
              )}

              <div className="relative h-6" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isHoldingSpeedBoost && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className="absolute top-20 left-1/2 -translate-x-1/2 liquid-glass-pill text-white font-semibold text-xs px-4 py-2 rounded-full flex items-center gap-2 z-[9010] player-accent-glow pointer-events-none"
          >
            <span className="animate-pulse">⚡</span>
            <span>2X SPEED BOOST</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mid-playback buffering spinner ONLY (never overlaps the initial loading title logo) */}
      {hasLoadedVideo && isBuffering && !playbackError && (
        <div className="absolute inset-0 flex items-center justify-center z-50 pointer-events-none transition-all duration-300">
          <div className="liquid-glass-pill p-4 rounded-full flex items-center justify-center shadow-2xl">
            <div
              className="w-10 h-10 border-[3px] border-white/15 rounded-full animate-spin"
              style={{ borderTopColor: 'var(--fluid-theme, #8B5CF6)' }}
            />
          </div>
        </div>
      )}

      {!hasLoadedVideo && (
        <div className="absolute top-5 left-5 z-[70] pointer-events-auto">
          <button
            onClick={onBack}
            className="p-3 liquid-glass-pill hover:scale-105 active:scale-95 transition-all text-white rounded-full"
            aria-label="Go back"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
        </div>
      )}

      {useEmbedFallback && embedProviders.length > 0 && (
        <div className="absolute inset-0 z-[80] bg-black flex flex-col">
          <div className="absolute top-4 left-4 right-4 z-[90] flex items-center justify-between gap-3 pointer-events-none">
            <div className="flex items-center gap-2 pointer-events-auto">
              {onBack && (
                <button
                  onClick={onBack}
                  className="p-2.5 liquid-glass-pill hover:scale-105 active:scale-95 transition-all text-white rounded-full"
                  aria-label="Go back"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}
              <div className="px-4 py-1.5 liquid-glass-pill rounded-full text-xs font-semibold text-white/90 truncate max-w-[220px] sm:max-w-xs">
                {resolvedTitle}
              </div>
            </div>
            <div className="flex items-center gap-2 pointer-events-auto">
              <select
                value={activeEmbedIdx}
                onChange={(e) => setActiveEmbedIdx(Number(e.target.value))}
                className="px-3 py-1.5 liquid-glass-pill rounded-full text-xs font-semibold text-white bg-black/70 border border-white/15 outline-none cursor-pointer"
                aria-label="Select embed provider"
              >
                {embedProviders.map((p, idx) => (
                  <option key={p.key} value={idx} className="bg-zinc-900 text-white">
                    {p.label}
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  setUseEmbedFallback(false);
                  retryPlayback();
                }}
                className="px-3 py-1.5 liquid-glass-pill rounded-full text-xs font-semibold text-white/85 hover:text-white transition-colors"
              >
                Direct Stream
              </button>
            </div>
          </div>
          <iframe
            key={embedProviders[activeEmbedIdx]?.url}
            src={embedProviders[activeEmbedIdx]?.url}
            className="w-full h-full border-0"
            allowFullScreen
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            referrerPolicy="origin"
            title={resolvedTitle}
          />
        </div>
      )}

      {(error || playbackError) && !loading && !useEmbedFallback && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/95 z-[60] text-center px-6">
           <p className="text-white text-lg font-semibold mb-2">
             {error || playbackError}
           </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => setUseEmbedFallback(true)}
                className="px-6 py-2 player-accent-button active:scale-95 text-white rounded-xl font-medium transition-all pointer-events-auto"
              >
                Switch to Embed Player
              </button>
              <button
                onClick={retryPlayback}
                className="px-6 py-2 liquid-glass-pill active:scale-95 text-white rounded-xl font-medium transition-all pointer-events-auto"
              >
                Retry
              </button>
              {onBack && (
                <button
                  onClick={onBack}
                  className="px-6 py-2 liquid-glass-pill active:scale-95 text-white rounded-xl font-medium transition-all pointer-events-auto"
                >
                  Go Back
                </button>
              )}
            </div>
        </div>
      )}

      {hasLoadedVideo && (
        <>
          <div 
            className={`absolute inset-0 pointer-events-none transition-opacity duration-700 ease-out ${(showControls || showSettings) ? "opacity-100" : "opacity-0"}`}
          >
         {/* Removed Dynamic Pause Ambient Blurred Backdrop */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/80 z-0 text-white"></div>
         {/* Center Controls — Liquid Glass */}
        <div className="absolute inset-0 flex items-center justify-center gap-6 md:gap-10 z-10 pointer-events-none">
          <button
            onClick={() => skip(-seekSeconds)}
            className="player-skip-btn liquid-glass-pill w-14 h-14 md:w-16 md:h-16 rounded-full flex items-center justify-center hover:scale-105 active:scale-95 transition-all pointer-events-auto"
            aria-label={`Back ${seekSeconds} seconds`}
          >
            <RotateCcw size={32} strokeWidth={1.9} />
            <span className="player-skip-label">{seekSeconds}</span>
          </button>
          
          {isBuffering ? (
            <div className="w-20 h-20 md:w-24 md:h-24" />
          ) : (
            <button
              onClick={togglePlay}
              className="liquid-glass-pill w-20 h-20 md:w-24 md:h-24 rounded-full flex items-center justify-center text-white shadow-2xl hover:scale-105 active:scale-95 transition-all pointer-events-auto"
              style={{
                boxShadow: '0 18px 48px -12px color-mix(in srgb, var(--fluid-theme, #8B5CF6) 45%, rgba(0, 0, 0, 0.85))',
              }}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              <div className="w-8 h-8 md:w-10 md:h-10 fill-current">
                {isPlaying ? (
                  <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 320 512"><path fill="currentColor" d="M48 64C21.5 64 0 85.5 0 112V400c0 26.5 21.5 48 48 48H80c26.5 0 48-21.5 48-48V112c0-26.5-21.5-48-48-48H48zm192 0c-26.5 0-48 21.5-48 48V400c0 26.5 21.5 48 48 48h32c26.5 0 48-21.5 48-48V112c0-26.5-21.5-48-48-48H240z"/></svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="100%" style={{ transform: "translateX(6%)" }} height="100%" viewBox="0 0 384 512"><path fill="currentColor" d="M73 39c-14.8-9.1-33.4-9.4-48.5-.9S0 62.6 0 80V432c0 17.4 9.4 33.4 24.5 41.9s33.7 8.1 48.5-.9L361 297c14.3-8.7 23-24.2 23-41s-8.7-32.2-23-41L73 39z"/></svg>
                )}
              </div>
            </button>
          )}

          <button
            onClick={() => skip(seekSeconds)}
            className="player-skip-btn liquid-glass-pill w-14 h-14 md:w-16 md:h-16 rounded-full flex items-center justify-center hover:scale-105 active:scale-95 transition-all pointer-events-auto"
            aria-label={`Forward ${seekSeconds} seconds`}
          >
            <RotateCw size={32} strokeWidth={1.9} />
            <span className="player-skip-label">{seekSeconds}</span>
          </button>
        </div>
        
        <div className="player-top-bar absolute top-0 left-0 right-0 p-4 sm:p-6 flex items-center justify-between z-20 pointer-events-none">
          <div className="flex flex-1 justify-start pointer-events-auto">
            <button onClick={onBack} className="p-3 liquid-glass-pill rounded-full hover:scale-105 active:scale-95 transition-all text-white">
              <ArrowLeft className="w-6 h-6" />
            </button>
          </div>
          
          <AnimatePresence>
            {isPlaying && (
              <motion.div 
                key="now-playing-info-box-playing"
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className="flex items-center gap-3 liquid-glass-pill rounded-full px-5 py-2 pointer-events-none"
              >
                 <div className="max-h-6 md:max-h-8 flex items-center justify-center">
                    {displayLogoUrl ? (
                      <img 
                        src={displayLogoUrl} 
                        className="h-5 md:h-7 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)] filter brightness-110"
                        alt={displayTitle}
                      />
                    ) : (
                      <h1 className="text-white text-sm md:text-base font-bold tracking-wide drop-shadow-md truncate max-w-[180px] sm:max-w-xs uppercase">
                        {displayTitle}
                      </h1>
                    )}
                 </div>
                {season !== undefined && episode !== undefined && (
                  <span className="text-white/65 text-[10px] md:text-xs font-bold tracking-[0.12em] font-mono uppercase border-l border-white/15 pl-3">
                     S{season} E{episode} 
                  </span>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-1 justify-end items-center gap-2 relative pointer-events-auto">
            {disableAdvertisements && (
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full liquid-glass-pill px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/80">
                <span className="w-1.5 h-1.5 rounded-full player-accent-bg" />
                Ad-Free
              </span>
            )}
            <button
              onClick={() => setUseEmbedFallback(true)}
              title="Switch to Embed Player"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full liquid-glass-pill px-3.5 py-2 text-[11px] font-semibold text-white/85 hover:text-white hover:scale-105 active:scale-95 transition-all"
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Embeds</span>
            </button>
            {downloads.length > 0 && (
              <div className="relative">
                <button 
                  onClick={() => setShowDownloads(!showDownloads)}
                  className="p-2.5 liquid-glass-pill rounded-full hover:text-white hover:scale-105 active:scale-95 transition-all text-white"
                >
                  <Download className="w-5 h-5" />
                </button>
                <AnimatePresence>
                  {showDownloads && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute top-full right-0 mt-3 bg-black/90 border border-white/10 backdrop-blur-xl rounded-xl shadow-2xl overflow-hidden min-w-[220px] z-[9002] pointer-events-auto"
                    >
                      <div className="py-2 max-h-[60vh] overflow-y-auto">
                        {downloads.map((dl, i) => (
                          <a 
                            key={i} 
                            href={dl.url || dl.link ? withFebboxToken(dl.url || dl.link) : undefined}
                            download
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex flex-col px-4 py-3 hover:bg-white/10 transition-colors text-white border-b border-white/5 last:border-0 cursor-pointer pointer-events-auto"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-semibold">{dl.quality || dl.label || 'Download'}</span>
                              {dl.size && <span className="text-xs text-white/60 bg-white/10 px-2 py-0.5 rounded uppercase font-mono">{dl.size}</span>}
                            </div>
                            {dl.source && (
                              <span className="text-xs text-white/50 mt-1">{dl.source}</span>
                            )}
                          </a>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
            
            <button onClick={handleCast} className="p-2.5 liquid-glass-pill rounded-full hover:text-white hover:scale-105 active:scale-95 transition-all text-white">
              <Cast className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="player-bottom-bar absolute bottom-0 w-full pl-3 pr-3 pb-3 sm:pl-6 sm:pr-6 sm:pb-6 z-20 pointer-events-none flex flex-col justify-end">
          
          <AnimatePresence>
            {!isPlaying && (
              <motion.div 
                key="now-playing-info-box-paused"
                initial={{ opacity: 0, x: -30, y: 10 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                exit={{ opacity: 0, x: -30, y: 10 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className="mb-2 sm:mb-4 md:mb-6 lg:mb-8 xl:mb-10 max-w-[85vw] sm:max-w-md md:max-w-xl lg:max-w-2xl xl:max-w-4xl pointer-events-none flex flex-col justify-end"
              >
                <div>
                  {displayLogoUrl ? (
                    <img 
                      src={displayLogoUrl} 
                      alt={displayTitle} 
                      className="max-h-6 sm:max-h-12 md:max-h-16 lg:max-h-20 xl:max-h-24 object-contain mb-1.5 md:mb-3 lg:mb-4 drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)] filter brightness-110" 
                    />
                  ) : (
                    <h1 
                      className="text-sm sm:text-lg md:text-3xl lg:text-4xl xl:text-5xl font-[900] tracking-tighter drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)] mb-1.5 md:mb-3 lg:mb-4 font-sans leading-none uppercase text-white"
                    >
                      {displayTitle}
                    </h1>
                  )}
                </div>
                {season !== undefined && episode !== undefined && (
                  <div className="text-white/60 text-[10px] sm:text-xs md:text-sm lg:text-base font-semibold tracking-wider mb-2 lg:mb-3 font-sans uppercase drop-shadow-md">
                     S{season} E{episode} 
                  </div>
                )}
                <div 
                  className="flex flex-wrap items-center gap-1.5 md:gap-3 lg:gap-4 text-white/80 text-[9px] sm:text-xs md:text-sm lg:text-base font-semibold tracking-wider font-mono mb-1.5 md:mb-3 lg:mb-4"
                >
                  {currentMeta.year && <span>{currentMeta.year}</span>}
                  {currentMeta.duration && <span>&bull; {currentMeta.duration}</span>}
                  {currentMeta.rating && (
                    <span className="flex items-center gap-1 text-yellow-400">
                      &bull;
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-3" viewBox="0 0 24 24" style={{ height: "12px" }}><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" fill="currentColor"/></svg>
                      {currentMeta.rating}
                    </span>
                  )}
                </div>
                <motion.p 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="block text-white/70 text-[10px] sm:text-xs md:text-sm lg:text-base xl:text-lg leading-tight sm:leading-normal md:leading-relaxed lg:leading-[1.6] drop-shadow-md line-clamp-3 sm:line-clamp-3 md:line-clamp-4 lg:line-clamp-5 xl:line-clamp-6"
                >
                  {getFullDescription(currentMeta.description)}
                </motion.p>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {showMobileVolume && (
              <motion.div 
                key="mobile-volume-toast"
                initial={{ opacity: 0, y: 15, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                transition={{ duration: 0.15 }}
                className="absolute bottom-28 left-1/2 -translate-x-1/2 bg-[#0c0c0e]/95 border border-white/10 backdrop-blur-md px-4 py-2 rounded-full flex items-center gap-3.5 shadow-2xl z-50 pointer-events-auto sm:hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleMute();
                  }}
                  className="text-white p-1 rounded-full hover:bg-white/10 active:scale-110 flex items-center justify-center shrink-0"
                >
                  <div className="w-4 h-4">
                    {isMuted || volume === 0 ? (
                      <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 576 512"><path fill="currentColor" d="M301.1 34.8C312.6 40 320 51.4 320 64V448c0 12.6-7.4 24-18.9 29.2s-25 3.1-34.4-5.3L131.8 352H64c-35.3 0-64-28.7-64-64V224c0-35.3 28.7-64 64-64h67.8L266.7 40.1c9.4-8.4 22.9-10.4 34.4-5.3zM425 167c9.4-9.4 24.6-9.4 33.9 0l47 47 47-47c9.4-9.4 24.6-9.4 33.9 0s9.4 24.6 0 33.9l-47 47 47 47c9.4 9.4 9.4 24.6 0 33.9s-24.6 9.4-33.9 0l-47-47-47 47c-9.4 9.4-24.6 9.4-33.9 0s-9.4-24.6 0-33.9l47-47-47-47c-9.4-9.4-9.4-24.6 0-33.9z"/></svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 640 512"><path fill="currentColor" d="M533.6 32.5C598.5 85.3 640 165.8 640 256s-41.5 170.8-106.4 223.5c-10.3 8.4-25.4 6.8-33.8-3.5s-6.8-25.4 3.5-33.8C557.5 398.2 592 331.2 592 256s-34.5-142.2-88.7-186.3c-10.3-8.4-11.8-23.5-3.5-33.8s23.5-11.8 33.8-3.5zM473.1 107c43.2 35.2 70.9 88.9 70.9 149s-27.7 113.8-70.9 149c-10.3 8.4-25.4 6.8-33.8-3.5s-6.8-25.4 3.5-33.8C475.3 341.3 496 301.1 496 256s-20.7-85.3-53.2-111.8c-10.3-8.4-11.8-23.5-3.5-33.8s23.5-11.8 33.8-3.5zm-60.5 74.5C434.1 199.1 448 225.9 448 256s-13.9 56.9-35.4 74.5c-10.3 8.4-25.4 6.8-33.8-3.5s-6.8-25.4 3.5-33.8C393.1 284.4 400 271 400 256s-6.9-28.4-17.7-37.3c-10.3-8.4-11.8-23.5-3.5-33.8s23.5-11.8 33.8-3.5zM301.1 34.8C312.6 40 320 51.4 320 64V448c0 12.6-7.4 24-18.9 29.2s-25 3.1-34.4-5.3L131.8 352H64c-35.3 0-64-28.7-64-64V224c0-35.3 28.7-64 64-64h67.8L266.7 40.1c9.4-8.4 22.9-10.4 34.4-5.3z"/></svg>
                    )}
                  </div>
                </button>
                <div className="w-24 relative flex items-center h-6 px-1 cursor-pointer touch-none">
                   <input 
                     type="range" 
                     min="0" 
                     max="1" 
                     step="0.05" 
                     value={isMuted ? 0 : volume} 
                     onChange={(e) => {
                       e.stopPropagation();
                       handleVolume(e);
                     }} 
                     onClick={(e) => e.stopPropagation()}
                     className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20 m-0 p-0" 
                     style={{WebkitAppearance: 'none', appearance: 'none', pointerEvents: 'auto'}} 
                   />
                   <div className="relative h-1 flex-1 rounded-full bg-white/30 pointer-events-none">
                      <div className="absolute inset-y-0 left-0 flex items-center justify-end rounded-full player-accent-bg" style={{ width: `${(isMuted ? 0 : volume) * 100}%` }}>
                         <div className="absolute w-3 h-3 bg-white rounded-full translate-x-1/2 shadow-md"></div>
                      </div>
                   </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="liquid-glass-card rounded-[26px] px-4 py-3.5 sm:px-6 sm:py-4 backdrop-blur-2xl pointer-events-auto">
          <div 
            className="w-full flex items-center mb-3.5 group/progress cursor-pointer relative pointer-events-auto"
            onMouseMove={handleProgressMouseMove}
            onMouseLeave={handleProgressMouseLeave}
          >
            <input 
              type="range"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={handleSeek}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-30 m-0"
            />
            {hoverTime !== null && (
              <div 
                className="absolute bottom-full mb-3 px-3 py-1 liquid-glass-pill rounded-xl text-xs font-semibold text-white pointer-events-none -translate-x-1/2 shadow-lg whitespace-nowrap z-[9005]"
                style={{ left: `${hoverPosition}%` }}
              >
                {formatTime(hoverTime)}
              </div>
            )}
            <div className="relative w-full h-1.5 group-hover/progress:h-2 transition-[height] bg-white/20 rounded-full">
              <div 
                className="absolute top-0 left-0 bottom-0 player-accent-bg rounded-full z-10 pointer-events-none"
                style={{ width: `${duration ? (currentTime / duration) * 100 : 0}%` }}
              ></div>
              <div 
                className="absolute top-1/2 w-4 h-4 player-accent-bg rounded-full shadow-md z-20 pointer-events-none scale-0 group-hover/progress:scale-100 transition-transform -translate-y-1/2 -translate-x-1/2"
                style={{ left: `${duration ? (currentTime / duration) * 100 : 0}%` }}
              ></div>
            </div>
          </div>
          <div className="flex items-center justify-between pointer-events-auto">
            <div className="flex items-center text-white space-x-1.5 sm:space-x-3 flex-1 min-w-0">
              <button onClick={togglePlay} className="p-1.5 sm:p-2 rounded-full hover:bg-white/10 transition-transform duration-100 flex items-center gap-2 sm:gap-3 active:scale-110 active:bg-white/30 shrink-0">
                <div className="w-5 h-5 sm:w-6 sm:h-6 fill-current">
                  {isPlaying ? (
                    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 320 512"><path fill="currentColor" d="M48 64C21.5 64 0 85.5 0 112V400c0 26.5 21.5 48 48 48H80c26.5 0 48-21.5 48-48V112c0-26.5-21.5-48-48-48H48zm192 0c-26.5 0-48 21.5-48 48V400c0 26.5 21.5 48 48 48h32c26.5 0 48-21.5 48-48V112c0-26.5-21.5-48-48-48H240z"/></svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" width="100%" style={{ transform: "translateX(5%)" }} height="100%" viewBox="0 0 384 512"><path fill="currentColor" d="M73 39c-14.8-9.1-33.4-9.4-48.5-.9S0 62.6 0 80V432c0 17.4 9.4 33.4 24.5 41.9s33.7 8.1 48.5-.9L361 297c14.3-8.7 23-24.2 23-41s-8.7-32.2-23-41L73 39z"/></svg>
                  )}
                </div>
              </button>
              <button onClick={() => skip(-seekSeconds)} title={`Back ${seekSeconds}s`} className="player-icon-btn hidden md:flex" aria-label={`Back ${seekSeconds} seconds`}>
                 <RotateCcw className="w-5 h-5 sm:w-6 sm:h-6" />
                 <span className="text-[11px] font-mono">{seekSeconds}</span>
               </button>
              <button onClick={() => skip(seekSeconds)} title={`Forward ${seekSeconds}s`} className="player-icon-btn hidden md:flex" aria-label={`Forward ${seekSeconds} seconds`}>
                 <RotateCw className="w-5 h-5 sm:w-6 sm:h-6" />
                 <span className="text-[11px] font-mono">{seekSeconds}</span>
               </button>
              
              <div className="flex items-center group/volume relative pl-0 shrink-0">
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.innerWidth < 640) {
                      setShowMobileVolume(!showMobileVolume);
                    } else {
                      toggleMute();
                    }
                  }} 
                  className="p-1.5 sm:p-2 rounded-full hover:bg-white/10 transition-transform duration-100 flex items-center gap-3 active:scale-110"
                >
                  <div className="w-5 h-5 sm:w-6 sm:h-6">
                    {isMuted || volume === 0 ? (
                      <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 576 512"><path fill="currentColor" d="M301.1 34.8C312.6 40 320 51.4 320 64V448c0 12.6-7.4 24-18.9 29.2s-25 3.1-34.4-5.3L131.8 352H64c-35.3 0-64-28.7-64-64V224c0-35.3 28.7-64 64-64h67.8L266.7 40.1c9.4-8.4 22.9-10.4 34.4-5.3zM425 167c9.4-9.4 24.6-9.4 33.9 0l47 47 47-47c9.4-9.4 24.6-9.4 33.9 0s9.4 24.6 0 33.9l-47 47 47 47c9.4 9.4 9.4 24.6 0 33.9s-24.6 9.4-33.9 0l-47-47-47 47c-9.4 9.4-24.6 9.4-33.9 0s-9.4-24.6 0-33.9l47-47-47-47c-9.4-9.4-9.4-24.6 0-33.9z"/></svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 640 512"><path fill="currentColor" d="M533.6 32.5C598.5 85.3 640 165.8 640 256s-41.5 170.8-106.4 223.5c-10.3 8.4-25.4 6.8-33.8-3.5s-6.8-25.4 3.5-33.8C557.5 398.2 592 331.2 592 256s-34.5-142.2-88.7-186.3c-10.3-8.4-11.8-23.5-3.5-33.8s23.5-11.8 33.8-3.5zM473.1 107c43.2 35.2 70.9 88.9 70.9 149s-27.7 113.8-70.9 149c-10.3 8.4-25.4 6.8-33.8-3.5s-6.8-25.4 3.5-33.8C475.3 341.3 496 301.1 496 256s-20.7-85.3-53.2-111.8c-10.3-8.4-11.8-23.5-3.5-33.8s23.5-11.8 33.8-3.5zm-60.5 74.5C434.1 199.1 448 225.9 448 256s-13.9 56.9-35.4 74.5c-10.3 8.4-25.4 6.8-33.8-3.5s-6.8-25.4 3.5-33.8C393.1 284.4 400 271 400 256s-6.9-28.4-17.7-37.3c-10.3-8.4-11.8-23.5-3.5-33.8s23.5-11.8 33.8-3.5zM301.1 34.8C312.6 40 320 51.4 320 64V448c0 12.6-7.4 24-18.9 29.2s-25 3.1-34.4-5.3L131.8 352H64c-35.3 0-64-28.7-64-64V224c0-35.3 28.7-64 64-64h67.8L266.7 40.1c9.4-8.4 22.9-10.4 34.4-5.3z"/></svg>
                    )}
                  </div>
                </button>
                <div className="w-0 overflow-hidden sm:group-hover/volume:w-24 transition-all duration-300 ease-out flex items-center h-10 -ml-2">
                  <div className="w-20 relative flex items-center h-full px-2 cursor-pointer touch-none">
                     <div className="relative h-1 flex-1 rounded-full bg-white/30">
                        <div className="absolute inset-y-0 left-0 flex items-center justify-end rounded-full bg-white" style={{ width: `${(isMuted ? 0 : volume) * 100}%` }}>
                           <div className="absolute w-3 h-3 bg-white rounded-full translate-x-1/2"></div>
                        </div>
                     </div>
                     <input type="range" min="0" max="1" step="0.05" value={isMuted ? 0 : volume} onChange={handleVolume} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20 m-0 p-0" style={{WebkitAppearance: 'none', appearance: 'none'}} />
                  </div>
                </div>
              </div>
              
              <button className="p-1 sm:p-2 rounded-full hover:bg-white/10 transition-transform duration-100 text-xs sm:text-sm font-medium text-white flex items-center gap-1 sm:gap-3 cursor-pointer active:scale-110 active:bg-white/30 whitespace-nowrap shrink-0">
                <span>{formatTime(currentTime)} / {formatTime(duration)}</span>
              </button>
            </div>

            <div className="flex items-center justify-end space-x-1.5 sm:space-x-3 text-white shrink-0">
              {season !== undefined && episode !== undefined && (
                <>
                  <button 
                    onClick={handleNextEpisode} 
                    title="Next Episode"
                    className="p-1.5 sm:p-2 rounded-full hover:bg-white/10 transition-transform duration-100 flex items-center gap-3 active:scale-110 active:bg-white/30 text-white"
                  >
                    <SkipForward className="w-5 h-5 sm:w-6 sm:h-6" fill="currentColor" />
                  </button>
                  <button 
                    onClick={() => setShowEpisodesModal(true)}
                    className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-white hover:bg-white/10 transition-colors duration-100 flex items-center gap-2 active:scale-95 active:bg-white/30"
                  >
                    <Copy className="w-4 h-4 sm:w-5 sm:h-5" />
                    <span className="text-sm sm:text-base font-semibold tracking-wide">Episodes</span>
                  </button>
                </>
              )}
              <button 
                onClick={() => {
                  setShowSettings(true);
                  setActiveSettingsTab('subtitles');
                }}
                className={`p-1.5 sm:p-2 rounded-full hover:bg-white/10 transition-transform duration-100 flex items-center gap-3 active:scale-110 active:bg-white/30 ${showSettings && activeSettingsTab === 'subtitles' ? 'player-accent-text bg-white/10' : 'text-white'}`}
              >
                <div className="w-5 h-5 sm:w-6 sm:h-6">
                  <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 25 20"><path transform="translate(-3 -6)" d="M25.5,6H5.5A2.507,2.507,0,0,0,3,8.5v15A2.507,2.507,0,0,0,5.5,26h20A2.507,2.507,0,0,0,28,23.5V8.5A2.507,2.507,0,0,0,25.5,6ZM5.5,16h5v2.5h-5ZM18,23.5H5.5V21H18Zm7.5,0h-5V21h5Zm0-5H13V16H25.5Z" fill="currentColor"></path></svg>
                </div>
              </button>
              <button onClick={togglePip} className="flex p-1.5 sm:p-2 rounded-full hover:bg-white/10 transition-transform duration-100 items-center gap-3 active:scale-110 active:bg-white/30">
                <div className="w-5 h-5 sm:w-6 sm:h-6">
                  <svg xmlns="http://www.w3.org/2000/svg" height="100%" width="100%" fill="currentColor" viewBox="0 0 24 24"><path d="M0 0h24v24H0z" fill="none"></path><path d="M19 7h-8v6h8V7zm2-4H3c-1.1 0-2 .9-2 2v14c0 1.1.9 1.98 2 1.98h18c1.1 0 2-.88 2-1.98V5c0-1.1-.9-2-2-2zm0 16.01H3V4.98h18v14.03z"></path></svg>
                </div>
              </button>
              <button 
                onClick={() => {
                  setShowSettings(!showSettings);
                  setActiveSettingsTab('main');
                }}
                className={`p-1.5 sm:p-2 rounded-full hover:bg-white/10 transition-transform duration-100 flex items-center gap-3 active:scale-110 active:bg-white/30 ${showSettings ? 'player-accent-text bg-white/10' : 'text-white'}`}
              >
                <div className="w-5 h-5 sm:w-6 sm:h-6">
                  <svg fill="currentColor" version="1.1" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 48.4 48.4"><path d="M48.4,24.2c0-1.8-1.297-3.719-2.896-4.285s-3.149-1.952-3.6-3.045c-0.451-1.093-0.334-3.173,0.396-4.705 c0.729-1.532,0.287-3.807-0.986-5.08c-1.272-1.273-3.547-1.714-5.08-0.985c-1.532,0.729-3.609,0.848-4.699,0.397 s-2.477-2.003-3.045-3.602C27.921,1.296,26,0,24.2,0c-1.8,0-3.721,1.296-4.29,2.895c-0.569,1.599-1.955,3.151-3.045,3.602 c-1.09,0.451-3.168,0.332-4.7-0.397c-1.532-0.729-3.807-0.288-5.08,0.985c-1.273,1.273-1.714,3.547-0.985,5.08 c0.729,1.533,0.845,3.611,0.392,4.703c-0.453,1.092-1.998,2.481-3.597,3.047S0,22.4,0,24.2s1.296,3.721,2.895,4.29 c1.599,0.568,3.146,1.957,3.599,3.047c0.453,1.089,0.335,3.166-0.394,4.698s-0.288,3.807,0.985,5.08 c1.273,1.272,3.547,1.714,5.08,0.985c1.533-0.729,3.61-0.847,4.7-0.395c1.091,0.452,2.476,2.008,3.045,3.604 c0.569,1.596,2.49,2.891,4.29,2.891c1.8,0,3.721-1.295,4.29-2.891c0.568-1.596,1.953-3.15,3.043-3.604 c1.09-0.453,3.17-0.334,4.701,0.396c1.533,0.729,3.808,0.287,5.08-0.985c1.273-1.273,1.715-3.548,0.986-5.08 c-0.729-1.533-0.849-3.61-0.398-4.7c0.451-1.09,2.004-2.477,3.603-3.045C47.104,27.921,48.4,26,48.4,24.2z M24.2,33.08 c-4.91,0-8.88-3.97-8.88-8.87c0-4.91,3.97-8.88,8.88-8.88c4.899,0,8.87,3.97,8.87,8.88C33.07,29.11,29.1,33.08,24.2,33.08z"></path></svg>
                </div>
              </button>
              <button onClick={toggleFullscreen} className="p-1.5 sm:p-2 rounded-full hover:bg-white/10 transition-transform duration-100 flex items-center gap-3 active:scale-110 active:bg-white/30">
                <div className="w-5 h-5 sm:w-6 sm:h-6">
                  <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 448 512"><path fill="currentColor" d="M32 32C14.3 32 0 46.3 0 64v96c0 17.7 14.3 32 32 32s32-14.3 32-32V96h64c17.7 0 32-14.3 32-32s-14.3-32-32-32H32zM64 352c0-17.7-14.3-32-32-32s-32 14.3-32 32v96c0 17.7 14.3 32 32 32h96c17.7 0 32-14.3 32-32s-14.3-32-32-32H64V352zM320 32c-17.7 0-32 14.3-32 32s14.3 32 32 32h64v64c0 17.7 14.3 32 32 32s32-14.3 32-32V64c0-17.7-14.3-32-32-32H320zM448 352c0-17.7-14.3-32-32-32s-32 14.3-32 32v64H320c-17.7 0-32 14.3-32 32s14.3 32 32 32h96c17.7 0 32-14.3 32-32V352z"></path></svg>
                </div>
              </button>
            </div>
          </div>
          </div>
        </div>

        {(showSettings || showEpisodesModal) && (
          <div 
            className="absolute inset-0 z-[8999] pointer-events-auto cursor-default bg-black/5" 
            onClick={() => {
              if (showSettings) {
                setShowSettings(false);
                setActiveSettingsTab('main');
              }
              if (showEpisodesModal) setShowEpisodesModal(false);
            }}
          />
        )}

        <AnimatePresence>
          {showEpisodesModal && (
            <motion.div
              initial={{ opacity: 0, y: 15, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 15, scale: 0.95 }}
              transition={popupTransition}
              className={`episodes-modal-container liquid-glass-card absolute z-[9000] border rounded-[20px] pointer-events-auto text-white select-none overflow-hidden flex flex-col ${isMobileFullscreen ? 'is-mobile-fullscreen-overlay' : ''} ${
                isMobileFullscreen 
                  ? 'top-3 bottom-3 right-3 w-[300px] max-w-[300px] max-h-none p-3.5' 
                  : 'bottom-24 right-4 sm:right-6 md:right-24 w-[calc(100vw-2rem)] sm:w-[380px] max-w-[380px] p-5 max-h-[65vh] sm:max-h-[75vh]'
              }`}
              style={glassSurfaceStyle}
              onClick={(e: React.MouseEvent) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4 pb-4 border-b border-white/[0.08] shrink-0">
                {showSeasons.length > 0 ? (
                  <select 
                    value={selectedSeason} 
                    onChange={(e) => setSelectedSeason(Number(e.target.value))}
                    className="bg-white/5 hover:bg-white/10 border border-white/[0.08] text-white font-bold text-[15px] rounded-xl px-3 py-1.5 outline-none cursor-pointer transition-all duration-150 decoration-none"
                    style={{ WebkitAppearance: 'none', MozAppearance: 'none', appearance: 'none', paddingRight: '2rem', backgroundImage: `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><polyline points='6 9 12 15 18 9'></polyline></svg>")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 0.5rem center', backgroundSize: '1rem' }}
                  >
                    {showSeasons.map((s: any) => (
                      <option key={s.season_number} value={s.season_number} className="bg-[#0c0c0e] text-white">
                        {s.name || `Season ${s.season_number}`}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-lg font-bold">Season {season} Episodes</span>
                )}
                <button onClick={() => setShowEpisodesModal(false)} className="p-2 hover:bg-white/10 rounded-full transition-colors active:scale-95">
                  <svg className="w-5 h-5 text-white/50" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
              <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar subpanel-scroll">
                {seasonEpisodes.length === 0 ? (
                   <div className="text-center py-6 text-white/50 text-sm">No episodes found.</div>
                ) : (
                  seasonEpisodes.map((ep, idx) => {
                    const isActive = (selectedSeason === season) && (ep.episode_number === episode);
                    return (
                      <div
                        key={idx}
                        onClick={() => {
                          if (onEpisodeChange && !isActive) {
                            onEpisodeChange(selectedSeason, ep.episode_number);
                            setShowEpisodesModal(false);
                          }
                        }}
                        className={`flex gap-3 p-2 rounded-xl transition-all cursor-pointer ${isActive ? 'border player-accent-border player-accent-glow' : 'hover:bg-white/[0.04] border border-transparent'}`}
                        style={isActive ? {
                          background: 'color-mix(in srgb, var(--fluid-theme, #8B5CF6) 18%, rgba(255,255,255,0.05))',
                        } : undefined}
                      >
                         <div className="w-24 h-14 bg-zinc-800 rounded-lg overflow-hidden shrink-0 relative flex items-center justify-center">
                            {ep.still_path ? (
                              <img src={tmdb.getImage(ep.still_path, 'w300')} alt={ep.name} className="w-full h-full object-cover" />
                            ) : (
                              <Play className="w-5 h-5 text-zinc-600" />
                            )}
                            {isActive && (
                              <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                                <span className="player-accent-text font-bold text-xs uppercase bg-black/60 px-2 py-0.5 rounded">Playing</span>
                              </div>
                            )}
                         </div>
                         <div className="flex flex-col overflow-hidden min-w-0 justify-center">
                            <span className={`text-sm font-semibold truncate ${isActive ? 'text-white' : 'text-white/80'}`}>{ep.episode_number}. {ep.name || `Episode ${ep.episode_number}`}</span>
                            <span className="text-xs text-white/50 truncate font-mono mt-1">{ep.runtime ? `${ep.runtime} min` : 'N/A'}</span>
                         </div>
                      </div>
                    )
                  })
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showSettings && (
            <motion.div
              initial={{ opacity: 0, y: 15, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 15, scale: 0.95 }}
              transition={popupTransition}
              className={`settings-modal-container liquid-glass-card absolute z-[9000] border rounded-2xl pointer-events-auto text-white select-none overflow-hidden font-medium ${isMobileFullscreen ? 'is-mobile-fullscreen-overlay' : ''} ${
                isMobileFullscreen 
                  ? 'top-3 bottom-3 right-3 w-[290px] max-w-[290px] max-h-none p-2' 
                  : 'bottom-24 right-4 sm:right-12 w-[calc(100vw-2rem)] sm:w-[380px] max-w-[380px] max-h-[85vh]'
              }`}
              style={glassSurfaceStyle}
              onClick={(e: React.MouseEvent) => e.stopPropagation()}
            >
              {activeSettingsTab === 'main' ? (
                <div className={`flex flex-col ${isMobileFullscreen ? 'h-full max-h-full' : 'max-h-[75vh]'}`}>
                  <div className={`overflow-y-auto custom-scrollbar flex-grow space-y-3 ${isMobileFullscreen ? 'p-1.5' : 'p-3'}`}>
                    
                    {/* Top 2x2 Grid card */}
                    <div className="settings-card">
                      <div className="grid grid-cols-2 gap-2">
                        {/* Quality */}
                        <button 
                          onClick={() => setActiveSettingsTab('quality')}
                          className="settings-tile"
                        >
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <Monitor className="w-3.5 h-3.5 text-white/40" />
                            <span className="text-[11px] font-medium tracking-[0.08em] uppercase text-white/40">Quality</span>
                          </div>
                          <span className="text-[17px] font-normal text-white truncate max-w-full block">{qualityOption}</span>
                        </button>

                        {/* Source / Server */}
                        <button 
                          onClick={() => setActiveSettingsTab('source')}
                          className="settings-tile"
                        >
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <Server className="w-3.5 h-3.5 text-white/40" />
                            <span className="text-[11px] font-medium tracking-[0.08em] uppercase text-white/40">Server</span>
                          </div>
                          <span className="text-[17px] font-normal text-white truncate max-w-full block">
                            {getFormattedServerName(activeSource?.source || activeSource?.label || 'Phoenix')}
                          </span>
                        </button>

                        {/* Subtitles */}
                        <button 
                          onClick={() => setActiveSettingsTab('subtitles')}
                          className="settings-tile"
                        >
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <Subtitles className="w-3.5 h-3.5 text-white/40" />
                            <span className="text-[11px] font-medium tracking-[0.08em] uppercase text-white/40">Subtitles</span>
                          </div>
                          <span className="text-[17px] font-normal text-white truncate max-w-full block">{subtitlesOption}</span>
                        </button>

                        {/* Video */}
                        <button 
                          onClick={() => setActiveSettingsTab('video')}
                          className="settings-tile"
                        >
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <Video className="w-3.5 h-3.5 text-white/40" />
                            <span className="text-[11px] font-medium tracking-[0.08em] uppercase text-white/40">Video</span>
                          </div>
                          <span className="text-[17px] font-normal text-white truncate max-w-full block">{videoRatio}</span>
                        </button>
                      </div>
                    </div>

                    {/* Playback & skip controls */}
                    <div className="settings-card">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => setActiveSettingsTab('playback_speed')}
                          className="settings-tile"
                        >
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <Zap className="w-3.5 h-3.5 player-accent-text" />
                            <span className="text-[11px] font-medium tracking-[0.08em] uppercase text-white/40">Speed</span>
                          </div>
                          <span className="text-[17px] font-normal text-white truncate max-w-full block">{playbackSpeed.toFixed(2).replace(/0$/, '')}x</span>
                        </button>

                        <button
                          onClick={() => setActiveSettingsTab('skip_segments')}
                          className="settings-tile"
                        >
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <CheckSquare className="w-3.5 h-3.5 player-accent-text" />
                            <span className="text-[11px] font-medium tracking-[0.08em] uppercase text-white/40">Skips</span>
                          </div>
                          <span className="text-[13px] font-normal text-white truncate max-w-full block">{skipSegmentsOption}</span>
                        </button>
                      </div>
                    </div>

                    {/* Download & Watch Party Card */}
                    <div className="settings-card space-y-0.5">
                      {/* Download */}
                      <button 
                        onClick={() => setActiveSettingsTab('downloads')}
                        className="settings-row"
                      >
                        <Download className="w-5 h-5 text-white/50" />
                        <span className="flex-1 text-left text-[15px] text-white">Download</span>
                        <ChevronRight className="w-4 h-4 text-white/25" />
                      </button>

                      {/* Watch Party */}
                      <button 
                        onClick={() => setActiveSettingsTab('watch_party')}
                        className="settings-row"
                      >
                        <Users className="w-5 h-5 text-white/50" />
                        <span className="flex-1 text-left text-[15px] text-white">Watch Party</span>
                        <ChevronRight className="w-4 h-4 text-white/25" />
                      </button>
                    </div>

                    {/* Subtitle toggle row & other Settings */}
                    <div className="settings-card space-y-0.5">
                      {/* Subtitles (Switch) */}
                      <div className="settings-row no-hover" style={{ cursor: 'default' }}>
                        <Subtitles className="w-5 h-5 text-white/50" />
                        <span className="flex-1 text-left text-[15px] text-white">Subtitles</span>
                        <button 
                          onClick={() => {
                            if (subtitlesOption === 'Off') {
                              const engSub = playerSubs.find(s => s.label.toLowerCase().includes('eng'));
                              if (engSub) {
                                setSubtitlesOption(engSub.label);
                              } else if (playerSubs.length > 0) {
                                setSubtitlesOption(playerSubs[0].label);
                              } else {
                                setSubtitlesOption('On');
                              }
                            } else {
                              setSubtitlesOption('Off');
                            }
                          }}
                          className={`settings-toggle ${subtitlesOption !== 'Off' ? 'on' : 'off'}`}
                        >
                          <div className="settings-toggle-knob" />
                        </button>
                      </div>

                      {/* Speed boost on hold */}
                      <div className="settings-row no-hover" style={{ cursor: 'default' }}>
                        <Zap className="w-5 h-5 text-white/50" />
                        <span className="flex-1 text-left text-[15px] text-white">Speed boost on hold</span>
                        <button 
                          onClick={() => setSpeedBoostOnHold(!speedBoostOnHold)}
                          className={`settings-toggle ${speedBoostOnHold ? 'on' : 'off'}`}
                        >
                          <div className="settings-toggle-knob" />
                        </button>
                      </div>
                    </div>

                  </div>
                </div>
              ) : (
                <div className={`p-4 flex flex-col ${isMobileFullscreen ? 'h-full max-h-full' : 'max-h-[70vh]'}`}>
                  {/* Header for Sub-panels */}
                  <div className={`flex items-center mb-4 border-b border-white/5 pb-3 ${activeCustomizeSubtitles ? 'justify-center relative' : 'justify-between gap-3'}`}>
                    <div className={activeCustomizeSubtitles ? "absolute left-0" : "flex items-center gap-3"}>
                      <button 
                        onClick={() => {
                           if (activeCustomizeSubtitles && activeSettingsTab === 'subtitles') {
                              setActiveCustomizeSubtitles(false);
                           } else if (activeOsSearch && activeSettingsTab === 'subtitles') {
                              setActiveOsSearch(false);
                           } else {
                              setActiveSettingsTab('main');
                           }
                        }} 
                        className="p-1.5 hover:bg-white/10 rounded-xl transition-colors text-white"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                    </div>
                    
                    <span className={activeCustomizeSubtitles ? "font-bold text-[17px] text-white/95 text-center block" : "font-semibold text-xs uppercase tracking-wider text-white/80"}>
                      {activeSettingsTab === 'quality' && 'Quality Settings'}
                      {activeSettingsTab === 'source' && 'Stream Sources'}
                      {activeSettingsTab === 'subtitles' && !activeCustomizeSubtitles && !activeOsSearch && 'Subtitles'}
                      {activeSettingsTab === 'subtitles' && activeCustomizeSubtitles && 'Customize Subtitles'}
                      {activeSettingsTab === 'subtitles' && activeOsSearch && 'OpenSubtitles Search'}
                      {activeSettingsTab === 'video' && 'Video Aspect Ratio'}
                      {activeSettingsTab === 'playback_speed' && 'Playback Settings'}
                      {activeSettingsTab === 'skip_segments' && 'Intro / Outro Skipping'}
                      {activeSettingsTab === 'watch_party' && 'Watch Party'}
                      {activeSettingsTab === 'downloads' && 'Downloads'}
                    </span>
                    {!activeCustomizeSubtitles && (
                      <div className="flex items-center">
                        {activeSettingsTab === 'subtitles' && !activeCustomizeSubtitles && !activeOsSearch && (
                          <button 
                            onClick={() => setActiveCustomizeSubtitles(true)}
                            className="text-xs font-semibold text-white/50 hover:text-white transition-colors uppercase tracking-wider"
                          >
                            Customize
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* QUALITY SUB-PANEL */}
                  {activeSettingsTab === 'quality' && (
                    <div className="flex flex-col gap-1 max-h-[250px] overflow-y-auto pr-1 subpanel-scroll">
                      {availableQualities.map((opt) => (
                        <div 
                          key={opt}
                          onClick={() => {
                            setQualityOption(opt);
                            setActiveSettingsTab('main');
                          }}
                          className="settings-row liquid-glass-pill hover:brightness-110"
                          style={playerOptionStyle(qualityOption === opt)}
                        >
                          <span className={qualityOption === opt ? 'player-accent-text' : 'text-zinc-300'}>{opt}</span>
                          {qualityOption === opt && <Check className="w-4 h-4 player-accent-text" />}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* STREAM SOURCES SUB-PANEL */}
                  {activeSettingsTab === 'source' && (
                    <div className="flex flex-col gap-1 max-h-[255px] overflow-y-auto pr-1 subpanel-scroll">
                      {[
                        'meowtv', 'cinezo', 'icefy', 'vidrock', 'vidlink', 'miruro-sub', 'miruro-dub', 
                        'vidzee', 'vidnest', 'vidnest-sub', 'vidnest-dub', 'fsharetv', 'fsonic', 
                        'toustream', 'vapor', 'moviebite', 'animehub', 'kiroku-sub', 'kiroku-dub'
                      ].map((serverName, i) => {
                        const capitalizedServerName = serverName.charAt(0).toUpperCase() + serverName.slice(1);
                        const availableSrc = sources?.find(s => s.source?.toLowerCase() === serverName.toLowerCase() || s.label?.toLowerCase() === serverName.toLowerCase() || (s.source?.toLowerCase()?.includes(serverName.toLowerCase())));
                        const isCurrent = activeSource?.url && availableSrc?.url === activeSource.url;
                        const isChecking = checkingSourceIdx === i;
                        const isError = sourceErrorIdx === i;

                        return (
                          <div 
                            key={i}
                            onClick={(e) => {
                              e.preventDefault();
                              if (availableSrc) {
                                if (!isCurrent) {
                                  pingSource(availableSrc, i);
                                } else {
                                  setActiveSettingsTab('main');
                                }
                              }
                            }}
                            className={`settings-row liquid-glass-pill text-sm ${!availableSrc ? 'opacity-40 cursor-not-allowed' : isChecking ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}
                            style={playerOptionStyle(!!isCurrent)}
                          >
                            <div className="flex flex-col text-left">
                              <span className={isCurrent ? 'player-accent-text font-bold' : (availableSrc ? 'text-zinc-300' : 'text-zinc-500')}>
                                {capitalizedServerName}
                              </span>
                              {(!availableSrc || isChecking || isError) && (
                                <span className="text-[10px] text-zinc-500 font-mono mt-0.5 uppercase">
                                  {!availableSrc ? 'UNAVAILABLE' : ''}
                                  {isChecking && <span className={!availableSrc ? 'ml-2 animate-pulse player-accent-text' : 'animate-pulse player-accent-text'}>Pinging...</span>}
                                  {isError && <span className={!availableSrc ? 'ml-2 text-red-500' : 'text-red-500'}>Content not available</span>}
                                </span>
                              )}
                            </div>
                            {isCurrent && <Check className="w-4 h-4 player-accent-text" />}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* SUBTITLES SUB-PANEL */}
                  {activeSettingsTab === 'subtitles' && !activeCustomizeSubtitles && !activeOsSearch && (
                    <div className="flex flex-col gap-3">
                      {/* Subtitle Delay Control */}
                      <div className="bg-white/5 border border-white/10 rounded-xl p-3 flex flex-col gap-2">
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] font-bold tracking-wider text-white/50 uppercase">Subtitle Delay</span>
                          <span className="player-accent-text font-mono text-xs font-bold">
                            {subDelay === 0 ? "0.0s (Sync)" : `${subDelay > 0 ? "+" : ""}${subDelay.toFixed(1)}s`}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSubDelay(prev => Math.max(-10, Number((prev - 0.1).toFixed(1))));
                            }}
                            className="w-7 h-7 rounded bg-white/5 hover:bg-white/10 flex items-center justify-center text-white active:scale-90 transition-all font-sans font-bold text-lg select-none"
                          >
                            -
                          </button>
                          <input 
                            type="range" 
                            min="-10" 
                            max="10" 
                            step="0.1"
                            value={subDelay} 
                            onChange={(e) => setSubDelay(parseFloat(e.target.value))} 
                            onClick={(e) => e.stopPropagation()}
                            className="flex-1 player-accent-accent bg-white/10 h-1 rounded-full appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full cursor-pointer" 
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSubDelay(prev => Math.min(10, Number((prev + 0.1).toFixed(1))));
                            }}
                            className="w-7 h-7 rounded bg-white/5 hover:bg-white/10 flex items-center justify-center text-white active:scale-90 transition-all font-sans font-bold text-lg select-none"
                          >
                            +
                          </button>
                        </div>
                        {subDelay !== 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSubDelay(0);
                            }}
                            className="text-[10px] uppercase font-bold text-zinc-500 hover:text-white transition-colors text-center w-full mt-0.5 flex items-center justify-center gap-1"
                          >
                            <RotateCcw className="w-2.5 h-2.5" /> Reset Delay
                          </button>
                        )}
                      </div>

                      <div className="h-px bg-white/5 my-1" />

                      <div className="flex flex-col gap-1 max-h-[170px] overflow-y-auto pr-1 subpanel-scroll">
                        {/* Standard Options */}
                        <div 
                          onClick={() => { setSubtitlesOption('Off'); setActiveSettingsTab('main'); }}
                          className="settings-row liquid-glass-pill hover:brightness-110"
                          style={playerOptionStyle(subtitlesOption === 'Off')}
                        >
                          <span className={subtitlesOption === 'Off' ? 'text-white' : 'text-zinc-400'}>Off</span>
                          {subtitlesOption === 'Off' && <Check className="w-4 h-4 text-white" />}
                        </div>
                        
                        <div 
                          onClick={() => {
                            const engSub = playerSubs.find(s => s.label.toLowerCase().includes('eng'));
                            if (engSub) {
                              setSubtitlesOption(engSub.label);
                            } else if (playerSubs.length > 0) {
                              setSubtitlesOption(playerSubs[0].label);
                            }
                            setActiveSettingsTab('main');
                          }}
                          className="settings-row liquid-glass-pill hover:brightness-110"
                          style={playerOptionStyle(false)}
                        >
                          <span className="text-zinc-400">Auto select</span>
                        </div>
                        
                        <div className="relative flex items-center justify-between py-2.5 px-3 rounded-xl hover:bg-white/5 cursor-pointer text-sm font-medium transition-colors overflow-hidden">
                          <span className="text-zinc-400 pointer-events-none">Drop or upload file</span>
                          <input
                            type="file"
                            accept=".srt,.vtt"
                            className="absolute inset-0 opacity-0 cursor-pointer"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const text = await file.text();
                              
                              let vttContent = text;
                              if (file.name.endsWith('.srt')) {
                                 vttContent = "WEBVTT\n\n" + text.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
                              }
                              const blob = new Blob([vttContent], { type: 'text/vtt' });
                              const url = URL.createObjectURL(blob);
                              const newSub = {
                                label: `Local: ${file.name.slice(0, 15)}`,
                                file: url,
                                source: 'Local', language: 'und'
                              };
                              setPlayerSubs(prev => [...prev, newSub]);
                              setSubtitlesOption(newSub.label);
                              setActiveSettingsTab('main');
                            }}
                          />
                        </div>
                        <div 
                          onClick={() => setActiveOsSearch(true)}
                          className="settings-row liquid-glass-pill hover:brightness-110"
                          style={playerOptionStyle(activeOsSearch)}
                        >
                          <span className="text-zinc-400">Search on OpenSubtitles</span>
                          <ChevronRight className="w-4 h-4 text-zinc-600" />
                        </div>

                        <div className="h-px bg-white/10 my-2 mx-2"></div>

                        {playerSubs && playerSubs.length > 0 ? (
                          playerSubs.map((sub: any, idx: number) => {
                            const opt = sub.label;
                            return (
                              <div 
                                key={`${opt}-${idx}`}
                                onClick={() => {
                                  setSubtitlesOption(opt);
                                  setActiveSettingsTab('main');
                                }}
                                className="settings-row liquid-glass-pill hover:brightness-110"
                                style={playerOptionStyle(subtitlesOption === opt)}
                              >
                                <span className={subtitlesOption === opt ? 'text-white font-bold' : 'text-zinc-300'}>{opt}</span>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-zinc-500 font-mono uppercase">{sub.language || 'und'}</span>
                                  <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="py-6 px-3 text-center">
                            <span className="text-xs text-zinc-500 block">No subtitles available for this Title.</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* OPEN SUBTITLES SEARCH SUB-PANEL */}
                  {activeSettingsTab === 'subtitles' && activeOsSearch && (
                    <div className="flex flex-col gap-3 max-h-[300px] overflow-y-auto pr-1 subpanel-scroll">
                      <form onSubmit={searchOpenSubtitles} className="flex gap-2 relative">
                         <input 
                           type="text" 
                           placeholder="Search movie/TV show..." 
                           value={osQuery}
                           onChange={(e) => setOsQuery(e.target.value)}
                           className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-white/40 placeholder:text-white/30"
                         />
                         <button type="submit" disabled={isOsLoading || !osQuery.trim()} className="player-accent-button disabled:opacity-50 text-white px-3 rounded-lg text-sm font-medium transition-all">
                            {isOsLoading ? '...' : 'Search'}
                         </button>
                      </form>
                      
                      {osError && <p className="text-red-400 text-xs text-center mt-2">{osError}</p>}
                      
                      {osResults.length > 0 ? (
                         <div className="flex flex-col gap-1 mt-2">
                            {osResults.map((sub, i) => (
                               <div 
                                 key={i} 
                                 onClick={() => addOsSubtitle(sub)}
                                 className="flex flex-col py-2 px-3 hover:bg-white/5 rounded-xl cursor-pointer transition-colors border border-white/5"
                               >
                                  <span className="text-sm text-white font-medium truncate">{sub.attributes?.files?.[0]?.file_name || 'Subtitle'}</span>
                                  <div className="flex items-center gap-2 mt-1">
                                     <span className="text-[10px] text-zinc-400 font-mono uppercase bg-white/10 px-1.5 py-0.5 rounded">{sub.attributes?.language || 'ENG'}</span>
                                     <span className="text-[10px] text-zinc-500">{sub.attributes?.release || 'Unknown Release'}</span>
                                  </div>
                               </div>
                            ))}
                         </div>
                      ) : (
                         !isOsLoading && osQuery && (
                            <div className="py-8 text-center text-zinc-500 text-xs">
                               No results found on OpenSubtitles.
                            </div>
                         )
                      )}
                    </div>
                  )}

                  {/* CUSTOMIZE SUBTITLES SUB-PANEL */}
                  {activeSettingsTab === 'subtitles' && activeCustomizeSubtitles && (
                     <div className="flex flex-col max-h-[380px] overflow-y-auto pr-2 custom-scrollbar text-white select-none subpanel-scroll">
                        <span className="text-[12px] font-bold tracking-wider text-white/50 mb-3 block uppercase font-sans">Quick Styles</span>
                        <div className="grid grid-cols-2 gap-3 mb-6">
                           {[
                             {name: 'Default', bg: 'bg-black/80', c: 'text-white', ts: 'none'},
                             {name: 'Clean', bg: 'bg-transparent', c: 'text-white', ts: '3px 3px 6px black'},
                             {name: 'High Contrast', bg: 'bg-black', c: 'text-white', ts: 'none', border: 'border border-white'},
                             {name: 'Cinema', bg: 'bg-black/50', c: 'text-yellow-400', ts: '3px 3px 6px black'}
                           ].map(style => {
                             const isSelected = 
                               (style.name === 'Default' && subBgColor === 'rgba(0,0,0,0.5)' && subColor === 'white' && subShadow === 'None') ||
                               (style.name === 'Clean' && subBgColor === 'transparent') ||
                               (style.name === 'High Contrast' && subBgColor === 'black' && subColor === 'white') ||
                               (style.name === 'Cinema' && subColor === '#facc15');
                             return (
                              <div 
                                key={style.name} 
                                onClick={() => {
                                   if(style.name === 'Default') { setSubBgColor('rgba(0,0,0,0.5)'); setSubColor('white'); setSubShadow('None'); setSubBgOpacity(50); }
                                   if(style.name === 'Clean') { setSubBgColor('transparent'); setSubColor('white'); setSubShadow('Shadow'); setSubBgOpacity(0); }
                                   if(style.name === 'High Contrast') { setSubBgColor('black'); setSubColor('white'); setSubShadow('None'); setSubBgOpacity(100); }
                                   if(style.name === 'Cinema') { setSubBgColor('rgba(0,0,0,0.5)'); setSubColor('#facc15'); setSubShadow('Shadow'); setSubBgOpacity(50); }
                                }}
                                className={`cursor-pointer rounded-2xl p-3 flex flex-col items-center justify-center gap-2 border transition-all duration-150 active:scale-95 ${
                                  isSelected 
                                  ? 'border-white/20 bg-[#2c2c2e]/90 shadow-[0_4px_20px_rgba(0,0,0,0.3)]' 
                                  : 'border-white/5 bg-[#1c1c1e]/60 hover:bg-[#2c2c2e]/40 hover:border-white/10'}`}
                              >
                                 <div className={`px-2.5 py-1 rounded text-xs font-semibold ${style.bg} ${style.c} ${style.border || ''}`} style={{textShadow: style.ts}}>Sample Text</div>
                                 <span className="text-[12px] font-medium text-white/80">{style.name}</span>
                              </div>
                             );
                           })}
                        </div>                        <span className="text-[12px] font-bold tracking-wider text-white/50 mb-4 block uppercase font-sans">Quick Adjustments</span>
                        
                        {/* Text Size (Quick) */}
                        <div className="mb-5">
                           <span className="text-[14px] font-semibold text-white/95 mb-2.5 block font-sans">Text Size</span>
                           <div className="grid grid-cols-3 gap-2">
                             {['Small', 'Medium', 'Large'].map((size) => {
                               const isSelected = subTextSizePreset === size;
                               return (
                                <button
                                  key={size}
                                  onClick={() => setSubTextSizePreset(size)}
                                  className={`py-2.5 rounded-xl font-bold flex items-center justify-center transition-all active:scale-95 border ${isSelected ? 'bg-[#2c2c2e] text-white border-white/15 shadow-md' : 'bg-[#1c1c1e]/60 text-zinc-400 hover:text-white hover:bg-[#2c2c2e]/40 border-white/5'}`}
                                >
                                   <span className="flex items-center justify-center font-sans font-bold" style={{ fontSize: size === 'Small' ? '12px' : size === 'Medium' ? '15px' : '18px' }}>A</span>
                                </button>
                               );
                             })}
                           </div>
                        </div>

                        {/* Position (Quick) */}
                        <div className="mb-5">
                           <span className="text-[14px] font-semibold text-white/95 mb-2.5 block font-sans">Position</span>
                           <div className="grid grid-cols-2 gap-2">
                              {['Bottom', 'Middle'].map(p => {
                                const isSelected = subPosition === p;
                                return (
                                 <button 
                                   key={p} 
                                   onClick={() => setSubPosition(p)} 
                                   className={`py-2.5 rounded-xl text-sm font-bold transition-all active:scale-95 border ${isSelected ? 'bg-[#2c2c2e] text-white border-white/15 shadow-md' : 'bg-[#1c1c1e]/60 text-zinc-400 hover:text-white hover:bg-[#2c2c2e]/40 border-white/5'}`}
                                 >
                                    {p}
                                 </button>
                                );
                              })}
                           </div>
                        </div>

                        {/* Background (Quick) */}
                        <div className="mb-5">
                           <span className="text-[14px] font-semibold text-white/95 mb-2.5 block font-sans">Background</span>
                           <div className="grid grid-cols-3 gap-2">
                              {['None', 'Light', 'Dark'].map(bg => {
                                let bgVal = bg === 'None' ? 'transparent' : bg === 'Light' ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,1)';
                                const isSelected = (bg === 'None' && subBgOpacity === 0) || (bg === 'Light' && subBgOpacity === 50) || (bg === 'Dark' && subBgOpacity === 100);
                                return (
                                <button 
                                  key={bg} 
                                  onClick={() => {
                                     setSubBgColor(bgVal);
                                     if(bgVal !== 'transparent'){
                                        setSubBgOpacity(bg === 'Light' ? 50 : 100);
                                     } else {
                                        setSubBgOpacity(0);
                                     }
                                  }} 
                                  className={`py-2.5 rounded-xl text-sm font-bold transition-all active:scale-95 border ${isSelected ? 'bg-[#2c2c2e] text-white border-white/15 shadow-md' : 'bg-[#1c1c1e]/60 text-zinc-400 hover:text-white hover:bg-[#2c2c2e]/40 border-white/5'}`}
                                >
                                   {bg}
                                </button>
                                );
                              })}
                           </div>
                        </div>

                        <div className="border-t border-white/10 my-1"></div>

                        {/* Advanced Settings Dropdown */}
                        <button 
                         onClick={() => setShowAdvancedSubSettings(!showAdvancedSubSettings)}
                         className="flex items-center justify-between w-full py-3.5 px-3 bg-white/5 hover:bg-white/10 rounded-xl transition-all mb-4 mt-2"
                        >
                           <span className="text-[15px] font-bold text-white/90">Advanced Settings</span>
                           <ChevronRight className={`w-4 h-4 opacity-75 transition-transform duration-200 ${showAdvancedSubSettings ? 'rotate-90' : ''}`} />
                        </button>

                        {showAdvancedSubSettings && (
                          <div className="flex flex-col gap-5 px-2 pb-4">
                            {/* Fix capitalization */}
                            <div className="flex items-center justify-between">
                                 <span className="text-[14px] font-bold text-white/95">Fix capitalization</span>
                                 <div 
                                   onClick={() => setSubFixCap(!subFixCap)}
                                   className={`w-11 h-6 shrink-0 relative transition-colors duration-200 rounded-full cursor-pointer p-0.5 ${subFixCap ? "player-accent-bg" : "bg-zinc-800"}`}
                                 >
                                   <div className={`w-5 h-5 bg-white rounded-full transition-transform duration-200 shadow-md ${subFixCap ? "translate-x-5" : ""}`} />
                                 </div>
                            </div>

                            <div className="h-[1px] bg-white/5 w-full"></div>

                            {/* Background opacity */}
                            <div>
                               <div className="flex items-center justify-between mb-2">
                                 <span className="text-[14px] font-bold text-white/95">Background opacity</span>
                                 <span className="text-[13px] font-mono font-bold text-white/80">{subBgOpacity}%</span>
                               </div>
                               <input 
                                 type="range" 
                                 min="0" 
                                 max="100" 
                                 step="1" 
                                 value={subBgOpacity} 
                                 onChange={(e) => {
                                   const val = parseInt(e.target.value);
                                   setSubBgOpacity(val);
                                   if (val === 0) {
                                     setSubBgColor('transparent');
                                   } else if (subBgColor === 'transparent') {
                                     setSubBgColor('rgba(0,0,0,0.5)');
                                   }
                                 }} 
                                 className="w-full player-accent-accent h-1 bg-white/10 rounded-lg appearance-none cursor-pointer" 
                               />
                            </div>

                            <div className="h-[1px] bg-white/5 w-full"></div>

                            {/* Background blur */}
                            <div className="flex justify-between items-center">
                              <div className="pr-4 flex flex-col font-sans">
                                <span className="text-[14px] font-bold text-white/95">Background blur</span>
                                <span className="text-[11px] text-zinc-500 leading-normal block mt-0.5">Disabling may fix flickering issues</span>
                              </div>
                              <div 
                                onClick={() => setSubBgBlur(!subBgBlur)}
                                className={`w-11 h-6 shrink-0 relative transition-colors duration-200 rounded-full cursor-pointer p-0.5 ${subBgBlur ? "player-accent-bg" : "bg-zinc-800"}`}
                              >
                                <div className={`w-5 h-5 bg-white rounded-full transition-transform duration-200 shadow-md ${subBgBlur ? "translate-x-5" : ""}`} />
                              </div>
                            </div>

                            <div className="h-[1px] bg-white/5 w-full"></div>

                            {/* Background blur intensity */}
                            <div className={!subBgBlur ? "opacity-50 pointer-events-none font-sans" : "font-sans"}>
                               <div className="flex items-center justify-between mb-2">
                                 <span className="text-[14px] font-bold text-white/95">Background blur intensity</span>
                                 <span className="text-[13px] font-mono font-bold text-white/80">{subBgBlurIntensity}%</span>
                               </div>
                               <input 
                                 type="range" 
                                 min="0" 
                                 max="100" 
                                 step="1" 
                                 disabled={!subBgBlur}
                                 value={subBgBlurIntensity} 
                                 onChange={(e) => setSubBgBlurIntensity(parseInt(e.target.value))} 
                                 className="w-full player-accent-accent h-1 bg-white/10 rounded-lg appearance-none cursor-pointer" 
                               />
                            </div>

                            <div className="h-[1px] bg-white/5 w-full"></div>

                            {/* Text size (Advanced) */}
                            <div>
                               <div className="flex items-center justify-between mb-2">
                                 <span className="text-[14px] font-bold text-white/95">Text size</span>
                                 <span className="text-[13px] font-mono font-bold text-white/80">{subTextSize}%</span>
                               </div>
                               <input 
                                 type="range" 
                                 min="50" 
                                 max="200" 
                                 step="10" 
                                 value={subTextSize} 
                                 onChange={(e) => setSubTextSize(parseInt(e.target.value))} 
                                 className="w-full player-accent-accent h-1 bg-white/10 rounded-lg appearance-none cursor-pointer" 
                               />
                            </div>

                            <div className="h-[1px] bg-white/5 w-full"></div>

                            {/* Text style */}
                            <div className="flex items-center justify-between font-sans">
                               <span className="text-[14px] font-bold text-white/95">Text style</span>
                               <div className="relative w-[130px]">
                                 <select 
                                   value={subTextStyle} 
                                   onChange={e => setSubTextStyle(e.target.value)} 
                                   className="w-full appearance-none bg-[#1c1c1e] hover:bg-[#2c2c2e] border border-white/10 rounded-xl py-2 pl-3.5 pr-8 text-[14px] font-bold focus:outline-none transition-all cursor-pointer text-white"
                                 >
                                   <option value="Default">Default</option>
                                   <option value="Serif">Serif</option>
                                   <option value="Mono">Mono</option>
                                   <option value="Cursive">Cursive</option>
                                 </select>
                                 <ChevronRight className="w-4 h-4 text-white/60 absolute right-3 top-[50%] -translate-y-[50%] rotate-90 pointer-events-none" />
                               </div>
                            </div>

                            <div className="h-[1px] bg-white/5 w-full"></div>

                            {/* Bold text */}
                            <div className="flex items-center justify-between font-sans">
                                 <span className="text-[14px] font-bold text-white/95">Bold text</span>
                                 <div 
                                   onClick={() => setSubBold(!subBold)}
                                   className={`w-11 h-6 shrink-0 relative transition-colors duration-200 rounded-full cursor-pointer p-0.5 ${subBold ? "player-accent-bg" : "bg-zinc-800"}`}
                                 >
                                   <div className={`w-5 h-5 bg-white rounded-full transition-transform duration-200 shadow-md ${subBold ? "translate-x-5" : ""}`} />
                                 </div>
                            </div>

                            <div className="h-[1px] bg-white/5 w-full font-sans"></div>

                            {/* Color */}
                            <div className="flex items-center justify-between font-sans">
                               <span className="text-[14px] font-bold text-white/95">Color</span>
                               <div className="flex gap-2 items-center font-sans">
                                 {['white', '#3b82f6', '#eab308', '#22c55e'].map(c => (
                                   <div 
                                     key={c}
                                     onClick={() => setSubColor(c)}
                                     className={`w-8 h-8 rounded-full cursor-pointer flex items-center justify-center border-2 border-transparent hover:scale-105 transition-transform`}
                                     style={{ backgroundColor: c, borderColor: subColor === c ? (c === 'white' ? 'white' : c) : 'transparent', outline: subColor === c ? '2px solid white' : 'none', outlineOffset: '2px' }}
                                   >
                                     {subColor === c && <Check className="w-4 h-4 text-black font-sans" />}
                                   </div>
                                 ))}
                                 <label className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 transition-colors flex items-center justify-center cursor-pointer ml-1 relative overflow-hidden">
                                   <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
                                   <input type="color" value={subColor.startsWith('#') && subColor.length === 7 ? subColor : '#ffffff'} onChange={e => setSubColor(e.target.value)} className="absolute opacity-0 w-8 h-8 pointer-events-auto cursor-pointer" />
                                 </label>
                               </div>
                            </div>

                            <div className="h-[1px] bg-white/5 w-full"></div>

                            {/* Background color */}
                            <div className="flex items-center justify-between font-sans">
                               <span className="text-[14px] font-bold text-white/95">Background color</span>
                               <div className="flex gap-2 items-center">
                                 <div 
                                    onClick={() => {
                                      setSubBgColor('transparent');
                                      setSubBgOpacity(0);
                                    }}
                                    className={`w-8 h-8 rounded-full border border-white/20 flex items-center justify-center cursor-pointer hover:scale-105 transition-transform ${subBgColor === 'transparent' ? 'ring-2 ring-white ring-offset-2 ring-offset-[#050506]' : ''}`}
                                 >
                                    <div className="w-full h-full rounded-full bg-[url('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAAXNSR0IArs4c6QAAACVJREFUKFNjZCASMDKgAnv37v3PwkAAxaAabBqR1YDNQFaDTA0ANiQTEX+557AAAAAASUVORK5CYII=')]" />
                                 </div>
                                 {['white', 'rgba(39,39,42,0.8)', 'rgba(82,82,91,0.8)'].map((c) => (
                                   <div 
                                     key={c}
                                     onClick={() => {
                                       setSubBgColor(c);
                                       if (subBgOpacity === 0) setSubBgOpacity(50);
                                     }}
                                     className={`w-8 h-8 rounded-full cursor-pointer border border-white/20 hover:scale-105 transition-transform ${subBgColor === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#050506]' : ''}`}
                                     style={{ backgroundColor: c === 'white' ? c : c.replace('0.8)', '1)') }}
                                   />
                                 ))}
                                 <label className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 transition-colors flex items-center justify-center cursor-pointer ml-1 relative overflow-hidden">
                                   <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
                                   <input type="color" value={subBgColor.startsWith('#') && subBgColor.length === 7 ? subBgColor : '#000000'} onChange={e => {
                                     setSubBgColor(e.target.value);
                                     if (subBgOpacity === 0) setSubBgOpacity(50);
                                   }} className="absolute opacity-0 w-8 h-8 pointer-events-auto cursor-pointer" />
                                 </label>
                               </div>
                            </div>

                            <div className="h-[1px] bg-white/5 w-full font-sans"></div>

                            {/* Overall transparency */}
                            <div>
                               <div className="flex items-center justify-between mb-2">
                                 <span className="text-[14px] font-bold text-white/95">Overall transparency</span>
                                 <span className="text-[13px] font-mono font-bold text-white/80">{subTransparency}%</span>
                               </div>
                               <input 
                                 type="range" 
                                 min="0" 
                                 max="100" 
                                 step="1" 
                                 value={subTransparency} 
                                 onChange={(e) => setSubTransparency(parseInt(e.target.value))} 
                                 className="w-full player-accent-accent h-1 bg-white/10 rounded-lg appearance-none cursor-pointer" 
                               />
                            </div>

                            <div className="h-[1px] bg-white/5 w-full"></div>

                            {/* Text shadow */}
                            <div className="flex items-center justify-between font-sans">
                               <span className="text-[14px] font-bold text-white/95">Text shadow</span>
                               <div className="relative w-[130px]">
                                 <select 
                                   value={subShadow} 
                                   onChange={e => setSubShadow(e.target.value)} 
                                   className="w-full appearance-none bg-[#1c1c1e] hover:bg-[#2c2c2e] border border-white/10 rounded-xl py-2 pl-3.5 pr-8 text-[14px] font-bold focus:outline-none transition-all cursor-pointer text-white font-sans"
                                 >
                                   <option value="Shadow">Shadow</option>
                                   <option value="None">None</option>
                                   <option value="Outline">Outline</option>
                                   <option value="Glow">Glow</option>
                                 </select>
                                 <ChevronRight className="w-4 h-4 text-white/60 absolute right-3 top-[50%] -translate-y-[50%] rotate-90 pointer-events-none" />
                               </div>
                            </div>

                            <div className="h-[1px] bg-white/5 w-full"></div>

                            {/* Vertical position */}
                            <div className="flex items-center justify-between font-sans font-sans">
                               <span className="text-[14px] font-bold text-white/95 font-sans">Vertical position</span>
                               <div className="relative w-[130px]">
                                 <select 
                                   value={subVerticalPosition} 
                                   onChange={e => setSubVerticalPosition(e.target.value)} 
                                   className="w-full appearance-none bg-[#1c1c1e] hover:bg-[#2c2c2e] border border-white/10 rounded-xl py-2 pl-3.5 pr-8 text-[14px] font-bold focus:outline-none transition-all cursor-pointer text-white"
                                 >
                                   <option value="Mid">Mid</option>
                                   <option value="Bottom">Bottom</option>
                                   <option value="Very Bottom">Very Bottom</option>
                                 </select>
                                 <ChevronRight className="w-4 h-4 text-white/60 absolute right-3 top-[50%] -translate-y-[50%] rotate-90 pointer-events-none" />
                               </div>
                            </div>

                            <div className="h-[1px] bg-white/5 w-full mt-2"></div>

                            {/* Reset to Default */}
                            <button 
                              onClick={() => {
                                setSubFixCap(false);
                                setSubBgOpacity(50);
                                setSubBgBlur(true);
                                setSubBgBlurIntensity(50);
                                setSubTextSize(100);
                                setSubTextStyle('Default');
                                setSubBold(false);
                                setSubColor('white');
                                setSubBgColor('rgba(0,0,0,0.5)');
                                setSubTransparency(100);
                                setSubShadow('Shadow');
                                setSubVerticalPosition('Mid');
                              }}
                              className="w-full bg-white/5 hover:bg-white/10 rounded-xl py-3.5 flex justify-center items-center gap-2 mt-4 font-bold text-[14px] transition-colors"
                            >
                               <RotateCcw className="w-4 h-4 opacity-80" /> <span>Reset to Default</span>
                            </button>

                          </div>
                        )}
                     </div>
                  )}

                  {/* ASPECT RATIO & FILTERS SUB-PANEL */}
                  {activeSettingsTab === 'video' && (
                    <div className="flex flex-col gap-1 pr-1 max-h-[350px] overflow-y-auto subpanel-scroll">
                      <div className="mb-2 uppercase text-[10px] text-zinc-500 font-bold ml-2">Aspect Ratio</div>
                      {([
                        { value: 'Auto', label: 'Auto (Contain)' },
                        { value: '16:9', label: '16:9 Wide' },
                        { value: '4:3', label: '4:3 Box' },
                        { value: '21:9', label: '21:9 Ultrawide' },
                        { value: '1:1', label: '1:1 Square' },
                        { value: 'Cover', label: 'Fill / Crop Cover' }
                      ] as const).map((opt) => (
                        <div 
                          key={opt.value}
                          onClick={() => {
                            setVideoRatio(opt.value);
                          }}
                          className="settings-row liquid-glass-pill hover:brightness-110"
                          style={playerOptionStyle(videoRatio === opt.value)}
                        >
                          <span className={videoRatio === opt.value ? 'player-accent-text' : 'text-zinc-300'}>{opt.label}</span>
                          {videoRatio === opt.value && <Check className="w-4 h-4 player-accent-text" />}
                        </div>
                      ))}
                      
                      <div className="h-px bg-white/10 my-3 mx-2"></div>
                      <div className="mb-2 uppercase text-[10px] text-zinc-500 font-bold ml-2">Filters</div>
                      
                      {/* Brightness */}
                      <div className="flex flex-col gap-2 px-2 py-1">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-zinc-300 font-medium">Brightness</span>
                          <span className="player-accent-text font-mono">{videoBrightness}%</span>
                        </div>
                        <input type="range" min="50" max="200" value={videoBrightness} onChange={(e) => setVideoBrightness(Number(e.target.value))} className="w-full player-accent-accent bg-white/10 h-1.5 rounded-full appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full" />
                      </div>

                      {/* Contrast */}
                      <div className="flex flex-col gap-2 px-2 py-1 mt-2">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-zinc-300 font-medium">Contrast</span>
                          <span className="player-accent-text font-mono">{videoContrast}%</span>
                        </div>
                        <input type="range" min="50" max="200" value={videoContrast} onChange={(e) => setVideoContrast(Number(e.target.value))} className="w-full player-accent-accent bg-white/10 h-1.5 rounded-full appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full" />
                      </div>

                      {/* Saturation */}
                      <div className="flex flex-col gap-2 px-2 py-1 mt-2">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-zinc-300 font-medium">Saturation</span>
                          <span className="player-accent-text font-mono">{videoSaturation}%</span>
                        </div>
                        <input type="range" min="0" max="200" value={videoSaturation} onChange={(e) => setVideoSaturation(Number(e.target.value))} className="w-full player-accent-accent bg-white/10 h-1.5 rounded-full appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full" />
                      </div>

                      <button 
                        onClick={() => {
                          setVideoRatio('Auto');
                          setVideoBrightness(100);
                          setVideoContrast(100);
                          setVideoSaturation(100);
                        }}
                        className="w-full bg-white/5 hover:bg-white/10 rounded-xl py-3.5 flex justify-center items-center gap-2 mt-4 font-bold text-[14px] transition-colors"
                      >
                         <RotateCcw className="w-4 h-4 opacity-80" /> <span>Reset to Default</span>
                      </button>
                    </div>
                  )}

                  {/* PLAYBACK SETTINGS SUB-PANEL */}
                  {activeSettingsTab === 'playback_speed' && (
                    <div className="flex flex-col gap-1 max-h-[350px] overflow-y-auto pr-1 subpanel-scroll">
                      <div className="mb-2 uppercase text-[10px] text-zinc-500 font-bold ml-2 mt-1">Playback Speed</div>
                      {([
                        { value: 0.5, label: '0.5x Slow' },
                        { value: 0.75, label: '0.75x' },
                        { value: 1.0, label: '1.0x (Normal)' },
                        { value: 1.25, label: '1.25x' },
                        { value: 1.5, label: '1.5x' },
                        { value: 2.0, label: '2.0x Fast' }
                      ]).map((opt) => (
                        <div 
                          key={opt.value}
                          onClick={() => {
                            setPlaybackSpeed(opt.value);
                            if (videoRef.current) {
                              videoRef.current.playbackRate = opt.value;
                            }
                          }}
                          className="settings-row liquid-glass-pill hover:brightness-110"
                          style={playerOptionStyle(playbackSpeed === opt.value)}
                        >
                          <span className={playbackSpeed === opt.value ? 'player-accent-text' : 'text-zinc-300'}>{opt.label}</span>
                          {playbackSpeed === opt.value && <Check className="w-4 h-4 player-accent-text" />}
                        </div>
                      ))}
                      
                      <div className="h-px bg-white/10 my-3 mx-2"></div>
                      <div className="mb-2 uppercase text-[10px] text-zinc-500 font-bold ml-2">Audio Enhancement</div>
                      
                      {/* Volume Boost */}
                      <div className="flex flex-col gap-2 px-2 py-1">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-zinc-300 font-medium">Volume Boost</span>
                          <span className="player-accent-text font-mono">{volumeBoost}%</span>
                        </div>
                        <input type="range" min="100" max="600" value={volumeBoost} onChange={(e) => setVolumeBoost(Number(e.target.value))} className="w-full player-accent-accent bg-white/10 h-1.5 rounded-full appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full mt-2 mb-2" />
                        <span className="text-[10px] text-zinc-500 text-center">Use carefully to prevent audio distortion.</span>
                      </div>
                    </div>
                  )}

                  {/* SKIP SEGMENTS SUB-PANEL */}
                  {activeSettingsTab === 'skip_segments' && (
                    <div className="flex flex-col gap-1 pr-1">
                      {['Off', 'Auto-Skip Intros (Real)', 'Auto-Skip Credits (Real)', 'Auto-Skip Intros (10s)', 'Auto-Skip Outros (15s)'].map((opt) => (
                        <div 
                          key={opt}
                          onClick={() => {
                            setSkipSegmentsOption(opt);
                            setActiveSettingsTab('main');
                          }}
                          className="settings-row liquid-glass-pill hover:brightness-110"
                          style={playerOptionStyle(skipSegmentsOption === opt)}
                        >
                          <span className={skipSegmentsOption === opt ? 'player-accent-text' : 'text-zinc-300'}>{opt}</span>
                          {skipSegmentsOption === opt && <Check className="w-4 h-4 player-accent-text" />}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* WATCH PARTY SUB-PANEL */}
                  {activeSettingsTab === 'watch_party' && (
                    <div className="flex flex-col p-2 text-center">
                      {!watchPartyActive ? (
                        <div>
                          <p className="text-xs text-zinc-400 leading-relaxed mb-4 font-sans">
                            Start a synchronized session to watch movies and series together with direct local synchronization.
                          </p>
                          <button 
                            onClick={() => {
                              const code = 'FLX-' + Math.random().toString(36).substring(2, 6).toUpperCase();
                              setWatchPartyCode(code);
                              setWatchPartyActive(true);
                              setPartyMembers(['You (Host)', 'Waiting for friends...']);
                            }}
                            className="w-full player-accent-button font-semibold text-xs sm:text-sm py-2 px-4 rounded-xl transition-all"
                          >
                            Create Watch Party
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col text-left">
                          <div className="bg-zinc-900 border border-white/5 rounded-xl p-3 mb-3 text-center">
                            <span className="text-[10px] text-zinc-500 font-semibold tracking-wider uppercase block mb-1">Party Code</span>
                            <span className="text-lg font-bold text-white font-mono tracking-wider">{watchPartyCode}</span>
                          </div>
                          
                          <div className="flex gap-2 mb-4">
                            <button 
                              onClick={() => {
                                navigator.clipboard.writeText(`${window.location.origin}/?party=${watchPartyCode}`).catch(()=>{});
                                setCopiedCode(true);
                                setTimeout(() => setCopiedCode(false), 2000);
                              }}
                              className="flex-1 bg-white/10 hover:bg-white/15 text-white py-1.5 px-3 rounded-lg text-xs font-semibold text-center transition-all"
                            >
                              {copiedCode ? 'Copied ✅' : 'Copy Party Link'}
                            </button>
                            <button 
                              onClick={() => {
                                setWatchPartyActive(false);
                                setWatchPartyCode('');
                              }}
                              className="bg-red-500/10 hover:bg-red-500/20 text-red-400 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
                            >
                              End Party
                            </button>
                          </div>

                          <div className="border-t border-white/5 pt-3">
                            <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mb-2">Members ({partyMembers.length - 1})</span>
                            <div className="flex flex-col gap-1.5">
                              {partyMembers.map((m, idx) => (
                                <div key={idx} className="flex items-center gap-2 text-xs">
                                  <div className={`w-2 h-2 rounded-full ${idx === 0 ? 'bg-green-500' : 'bg-yellow-500 animate-pulse'}`} />
                                  <span className={idx === 0 ? 'text-zinc-300 font-medium' : 'text-zinc-500 italic font-sans'}>{m}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* DOWNLOADS SUB-PANEL */}
                  {activeSettingsTab === 'downloads' && (
                    <div className="flex flex-col gap-1 max-h-[255px] overflow-y-auto pr-1 subpanel-scroll">
                      {downloads && downloads.length > 0 ? (
                        downloads.map((dl, i) => (
                          <a 
                            key={i} 
                            href={dl.url || dl.link ? withFebboxToken(dl.url || dl.link) : undefined}
                            download
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex flex-col px-3 py-2.5 hover:bg-white/5 rounded-xl transition-colors text-white border-b border-white/5 last:border-0 cursor-pointer pointer-events-auto"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-semibold">{dl.quality || dl.label || 'Download'}</span>
                              {dl.size && <span className="text-[10px] text-white/70 bg-white/10 px-1.5 py-0.5 rounded font-mono uppercase">{dl.size}</span>}
                            </div>
                            <span className="text-[10px] text-zinc-500 mt-1 uppercase truncate text-left block">
                              {dl.source || 'Direct Server'}
                            </span>
                          </a>
                        ))
                      ) : (
                        <span className="text-xs text-zinc-500 py-6 px-3 block text-center">No downloads found for this file.</span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        </div>

        {/* Persistent, Non-fading Real-time skip buttons from TheIntroDB */}
        <AnimatePresence>
          {activeSegment && (
            <>
              {/* Left Side Skip Button */}
              <motion.div
                initial={{ opacity: 0, y: 15, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 15, scale: 0.95 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                className="absolute bottom-[110px] sm:bottom-[110px] md:bottom-[120px] left-4 md:left-[32px] z-[250] pointer-events-auto"
              >
                <button
                  id="skipBtn"
                  onClick={() => {
                    const video = videoRef.current;
                    if (!video) return;
                    const total = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : duration;
                    const target = Math.max(0, Math.min(total || activeSegment.endMs / 1000, activeSegment.endMs / 1000));
                    video.currentTime = target;
                    setCurrentTime(target);
                    autoSkippedSegmentsRef.current.add(activeSegment.id);
                  }}
                  className="flex items-center gap-2 theme-btn-primary hover:scale-105 active:scale-95 px-7 py-3.5 rounded-full font-bold text-sm shadow-2xl transition-all border border-white/20 pointer-events-auto"
                  style={{
                    boxShadow: "0 10px 30px rgba(0,0,0,0.5)"
                  }}
                >
                  <span className="uppercase tracking-wide font-sans">{activeSegment.label}</span>
                  <Play className="w-4 h-4 fill-current ml-1" />
                </button>
              </motion.div>

              {/* Right Side Next Episode Pill */}
              {activeSegment.type === 'credits' && season !== undefined && episode !== undefined && (
                seasonEpisodes.some((ep: any) => ep.episode_number === episode + 1) ||
                showSeasons.some((s: any) => s.season_number === season + 1 && Number(s.episode_count) > 0)
              ) && (
                <motion.div
                  initial={{ opacity: 0, y: 15, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 15, scale: 0.95 }}
                  transition={{ duration: 0.25, ease: "easeOut", delay: 0.2 }}
                  className="absolute bottom-[110px] sm:bottom-[110px] md:bottom-[120px] right-4 md:right-[32px] z-[95] pointer-events-auto"
                >
                  <button 
                    onClick={() => {
                      if (season !== undefined && episode !== undefined) handleNextEpisode();
                    }}
                    className="relative overflow-hidden flex items-center gap-2 hover:scale-105 active:scale-95 px-6 py-3 rounded-full text-white font-bold text-sm shadow-[0_10px_30px_rgba(0,0,0,0.5)] transition-all border border-white/10 pointer-events-auto bg-zinc-900/80"
                  >
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: "100%" }}
                      transition={{ duration: 3, ease: "linear" }}
                      onAnimationComplete={() => {
                        if (season !== undefined && episode !== undefined) handleNextEpisode();
                      }}
                      className="absolute left-0 top-0 bottom-0 bg-white"
                    />
                    <span className="relative z-10 text-white font-sans mix-blend-difference tracking-wide uppercase">Next: E{episode + 1}</span>
                    <SkipForward className="relative z-10 w-4 h-4 fill-current ml-1 text-white mix-blend-difference" />
                  </button>
                </motion.div>
              )}
            </>
          )}
        </AnimatePresence>
      </>
      )}
    </div>
  );
}

