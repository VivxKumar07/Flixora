
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { AnimatePresence, motion as m } from 'framer-motion';
import {
  ArrowLeft, ArrowUpDown, Check, ChevronDown, ChevronRight,
  Copy, DownloadCloud, Info, Play, Plus, Star, X
} from 'lucide-react';
import { Movie, Episode, CastMember } from '../types';
import { useBrand } from '../components/BrandContext';
import { useAuth } from '../components/AuthContext';
import { tmdb } from '../lib/tmdb';
import { getDownloadsUrl } from '../hooks/useStream';
import { useDevice } from '../hooks/useDevice';
import { AddToListMenu } from '../components/AddToListMenu';
import FlixoraSignature from '../components/FlixoraSignature';
import AdsterraNativeBanner from '../components/AdsterraNativeBanner';
import AdsterraBanner, { AdsterraResponsiveLeaderboard, SMARTLINK_DIRECTYP, SMARTLINK_ASIAFILM } from '../components/AdsterraBanner';

const motion = m as any;

interface DetailsViewProps {
  movie: Movie;
  movies?: Movie[];
  onClose: () => void;
  onPlay: (season?: number, episode?: number) => void;
  onSelectMovie?: (movie: Movie) => void;
}

type RailScroll = {
  ref: React.RefObject<HTMLDivElement>;
  state: { left: boolean; end: boolean };
};

const imageUrl = (path: string | undefined | null, size: string) => {
  if (!path) return '';
  return path.startsWith('/') ? tmdb.getImage(path, size) : path;
};

const formatRuntime = (minutes?: number) => {
  if (!minutes) return '—';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
};

const formatCurrency = (value?: number) => {
  if (!value) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
};

const getEndTime = (minutes?: number) => {
  if (!minutes) return '';
  return new Date(Date.now() + minutes * 60000).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
};

function useRailScroll(contentKey?: unknown): RailScroll {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState({ left: false, end: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const { scrollLeft, clientWidth, scrollWidth } = el;
    setState({
      left: scrollLeft > 8,
      end: scrollWidth <= clientWidth + 8 || Math.ceil(scrollLeft + clientWidth) >= scrollWidth - 8,
    });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const frame = requestAnimationFrame(update);
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [update, contentKey]);

  return { ref, state };
}

const scrollRail = (ref: React.RefObject<HTMLDivElement>, direction: 'left' | 'right') => {
  if (!ref.current) return;
  const { scrollLeft, clientWidth } = ref.current;
  ref.current.scrollTo({
    left: direction === 'left' ? scrollLeft - clientWidth * 0.82 : scrollLeft + clientWidth * 0.82,
    behavior: 'smooth',
  });
};

const Fact: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="flex items-start justify-between gap-6 border-b border-white/[0.07] pb-4 last:border-0 last:pb-0">
    <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/35 shrink-0 pt-1">{label}</span>
    <span className="text-sm font-semibold text-white/85 text-right">{value}</span>
  </div>
);

const SectionTitle: React.FC<{ eyebrow: string; title: string; subtitle?: string }> = ({ eyebrow, title, subtitle }) => (
  <div>
    <p className="details-eyebrow text-[10px] font-bold uppercase">{eyebrow}</p>
    <h2 className="mt-1 text-xl md:text-2xl font-bold tracking-tight text-white">{title}</h2>
    {subtitle && <p className="mt-1 text-sm text-white/40">{subtitle}</p>}
  </div>
);

const EpisodeCard: React.FC<{ episode: Episode; onPlay: () => void }> = ({ episode, onPlay }) => (
  <button onClick={onPlay} className="details-card group w-[248px] md:w-[300px] flex-none text-left overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
    <div className="details-episode-image relative aspect-video overflow-hidden bg-black/40">
      {episode.thumbnail ? (
        <img src={episode.thumbnail} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
      ) : (
        <div className="flex h-full items-center justify-center text-xs uppercase tracking-widest text-white/20">No still</div>
      )}
      <span className="absolute left-3 top-3 z-10 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-bold text-white/90">
        E{episode.episode_number}
      </span>
      <span className="absolute inset-0 z-10 flex items-center justify-center opacity-0 transition-opacity duration-300 group-hover:opacity-100">
        <span className="flex h-12 w-12 items-center justify-center rounded-full liquid-glass-pill text-white">
          <Play size={18} fill="currentColor" className="ml-0.5" />
        </span>
      </span>
    </div>
    <div className="space-y-1.5 p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="line-clamp-1 text-sm font-bold text-white">{episode.title || `Episode ${episode.episode_number}`}</h3>
        <span className="shrink-0 text-[11px] text-white/40">{episode.runtime}</span>
      </div>
      <p className="line-clamp-2 text-xs leading-relaxed text-white/45">{episode.description}</p>
    </div>
  </button>
);

const EpisodeListItem: React.FC<{ episode: Episode; index: number; onPlay: () => void }> = ({ episode, index, onPlay }) => (
  <button onClick={onPlay} className="details-card group flex w-full gap-4 rounded-2xl border border-transparent p-3 text-left hover:border-white/10 hover:bg-white/[0.04] md:gap-6">
    <span className="details-number hidden w-10 shrink-0 pt-4 text-center text-3xl font-bold md:block">{index + 1}</span>
    <div className="relative aspect-video w-40 flex-none overflow-hidden rounded-xl bg-black/40 md:w-56">
      {episode.thumbnail ? (
        <img src={episode.thumbnail} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full items-center justify-center text-[10px] uppercase tracking-widest text-white/20">No still</div>
      )}
      <span className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity group-hover:opacity-100">
        <Play size={24} fill="white" className="text-white" />
      </span>
    </div>
    <div className="min-w-0 flex-1 py-1">
      <div className="flex items-start justify-between gap-4">
        <h3 className="text-base font-bold text-white md:text-lg">{episode.title}</h3>
        <span className="shrink-0 text-xs text-white/40">{episode.runtime}</span>
      </div>
      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-white/50">{episode.description}</p>
    </div>
  </button>
);

const DetailsView: React.FC<DetailsViewProps> = ({ movie: initialMovie, onClose, onPlay, onSelectMovie }) => {
  const { detailViewType, episodeViewStyle, useImageLogos } = useBrand();
  const { isMobile } = useDevice();
  const { watchlist } = useAuth();
  const tmdbId = initialMovie.tmdb_id || initialMovie.id;
  const rawType = (initialMovie as any).type as string | undefined;
  const isSeries =
    rawType === 'TV Show' ||
    rawType === 'Anime' ||
    rawType === 'Series' ||
    (initialMovie as any).media_type === 'tv' ||
    !!(initialMovie as any).first_air_date;

  const [details, setDetails] = useState<any>(null);
  const [cast, setCast] = useState<CastMember[]>([]);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [recommendations, setRecommendations] = useState<Movie[]>([]);
  const [trailers, setTrailers] = useState<any[]>([]);
  const [logoPath, setLogoPath] = useState<string | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [loadingLogo, setLoadingLogo] = useState(true);
  const [loadingEpisodes, setLoadingEpisodes] = useState(false);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [seasonOpen, setSeasonOpen] = useState(false);
  const [episodeSortOrder, setEpisodeSortOrder] = useState<'asc' | 'desc'>('asc');
  const [showAllEpisodes, setShowAllEpisodes] = useState(false);
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);
  const [activeTrailer, setActiveTrailer] = useState<string | null>(null);
  const [downloads, setDownloads] = useState<any[]>([]);
  const [showDownloads, setShowDownloads] = useState(false);
  const [isAddToListOpen, setIsAddToListOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const seasonRef = useRef<HTMLDivElement>(null);
  const downloadRef = useRef<HTMLDivElement>(null);
  const addToListRef = useRef<HTMLDivElement>(null);

  const episodesRail = useRailScroll(`${selectedSeason}-${episodeSortOrder}-${episodeViewStyle}-${episodes.length}`);
  const castRail = useRailScroll(cast.length);
  const recRail = useRailScroll(recommendations.length);
  const trailerRail = useRailScroll(trailers.length);

  const sortedEpisodes = useMemo(
    () => [...episodes].sort((a, b) =>
      episodeSortOrder === 'asc' ? a.episode_number - b.episode_number : b.episode_number - a.episode_number
    ),
    [episodes, episodeSortOrder]
  );

  // Long-running shows can have 100+ episodes in one season. Keep the first
  // screen cheap and let the viewer opt into the full list.
  const visibleEpisodes = showAllEpisodes ? sortedEpisodes : sortedEpisodes.slice(0, 24);

  const seasonCount = details?.number_of_seasons || 1;
  const runtime = details?.runtime || details?.episode_run_time?.[0] || 0;
  const releaseDate = initialMovie.release_date || details?.release_date || details?.first_air_date;
  const ratingLabel =
    details?.content_ratings?.results?.find((r: any) => r.iso_3166_1 === 'US')?.rating ||
    details?.content_rating ||
    (isSeries ? 'TV-MA' : 'PG-13');
  const director = details?.credits?.crew?.find((c: any) => c.job === 'Director')?.name;
  const studio = details?.production_companies?.[0]?.name;
  const network = details?.networks?.map((n: any) => n.name).filter(Boolean).join(', ');
  const collection = details?.belongs_to_collection?.name;
  const isInWatchlist = watchlist.some(m => m.id === initialMovie.id);

  const backdropUrl = imageUrl(initialMovie.backdrop || initialMovie.poster, 'w1280');

  const fetchSeasonEpisodes = useCallback(async (seasonNum: number) => {
    setLoadingEpisodes(true);
    try {
      const epData = await tmdb.fetch(`/tv/${tmdbId}/season/${seasonNum}`, {
        append_to_response: 'videos',
      });
      if (!epData?.episodes) return;

      const mapped: Episode[] = epData.episodes.map((ep: any) => ({
        id: ep.episode_number,
        title: ep.name,
        runtime: ep.runtime ? `${ep.runtime}m` : '—',
        description: ep.overview || 'No description available for this episode.',
        thumbnail: imageUrl(ep.still_path, 'w500') || imageUrl(initialMovie.backdrop, 'w500'),
        progress: 0,
        season_number: seasonNum,
        episode_number: ep.episode_number,
        air_date: ep.air_date,
      }));
      setEpisodes(mapped);
      setSelectedSeason(seasonNum);
      setShowAllEpisodes(false);

      const seasonVideos = (epData.videos?.results || []).filter(
        (v: any) => v.site === 'YouTube' && ['Trailer', 'Teaser', 'Clip'].includes(v.type)
      );
      if (seasonVideos.length) {
        setTrailers(seasonVideos.slice(0, 6));
      }
    } catch (error) {
      console.error('Failed to load episodes:', error);
    } finally {
      setLoadingEpisodes(false);
    }
  }, [tmdbId, initialMovie.backdrop]);

  useEffect(() => {
    let alive = true;
    setDetails(null);
    setCast([]);
    setEpisodes([]);
    setRecommendations([]);
    setTrailers([]);
    setLogoPath(null);
    setLoadingDetails(true);
    setLoadingLogo(true);
    setSynopsisExpanded(false);
    setShowAllEpisodes(false);
    setActiveTrailer(null);

    const type = isSeries ? 'tv' : 'movie';

    const load = async () => {
      const [detailsResult, imagesResult] = await Promise.allSettled([
        tmdb.fetch(`/${type}/${tmdbId}`, {
          append_to_response: 'credits,recommendations,similar,videos',
        }),
        tmdb.fetch(`/${type}/${tmdbId}/images`, {
          include_image_language: 'en,null,hi,ta,te,ml,kn,ko,ja,zh,es,fr,de,it,pt,ru',
        }),
      ]);

      if (!alive) return;

      if (detailsResult.status === 'fulfilled' && detailsResult.value) {
        const data = detailsResult.value;
        setDetails(data);

        const youtube = (data.videos?.results || []).filter((v: any) => v.site === 'YouTube');
        setTrailers(
          youtube
            .filter((v: any) => ['Trailer', 'Teaser', 'Clip'].includes(v.type))
            .slice(0, 6)
        );

        const mappedCast: CastMember[] = (data.credits?.cast || []).slice(0, 14).map((c: any) => ({
          id: c.id,
          name: c.name,
          character: c.character,
          image: imageUrl(c.profile_path, 'w185') ||
            `https://ui-avatars.com/api/?name=${encodeURIComponent(c.name)}&background=151519&color=fff`,
        }));
        setCast(mappedCast);

        const rawRecs = data.recommendations?.results?.length
          ? data.recommendations.results
          : data.similar?.results || [];
        const mappedRecs: Movie[] = rawRecs.slice(0, 24).map((item: any) => ({
          id: item.id,
          tmdb_id: item.id,
          title: item.title || item.name || 'Untitled',
          poster: item.poster_path || '',
          backdrop: item.backdrop_path || '',
          rating: Number(item.vote_average?.toFixed(1)) || 0,
          year: (item.release_date || item.first_air_date || '').split('-')[0] || 'N/A',
          type: item.first_air_date ? 'TV Show' : 'Movie',
          description: item.overview || '',
        })).filter((item: Movie) => item.poster);
        setRecommendations(mappedRecs);

        if (isSeries) fetchSeasonEpisodes(1);
      }

      if (imagesResult.status === 'fulfilled' && imagesResult.value?.logos?.length) {
        const logos = imagesResult.value.logos;
        const english = logos.find((l: any) => l.iso_639_1 === 'en');
        setLogoPath(english?.file_path || logos[0].file_path);
      }

      if (alive) {
        setLoadingLogo(false);
        setLoadingDetails(false);
      }
    };

    load();
    return () => { alive = false; };
  }, [tmdbId, isSeries, fetchSeasonEpisodes]);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (seasonRef.current && !seasonRef.current.contains(target)) setSeasonOpen(false);
      if (downloadRef.current && !downloadRef.current.contains(target)) setShowDownloads(false);
      if (addToListRef.current && !addToListRef.current.contains(target)) setIsAddToListOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleFetchDownloads = useCallback(() => {
    const downloadsUrl = getDownloadsUrl(
      tmdbId,
      isSeries ? selectedSeason : undefined,
      isSeries ? 1 : undefined
    );
    fetch(downloadsUrl)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setDownloads(data);
        else if (data?.downloads) setDownloads(data.downloads);
        else if (Array.isArray(data?.items)) setDownloads(data.items);
        else setDownloads([]);
      })
      .catch(error => {
        console.error('Failed to load downloads:', error);
        setDownloads([]);
      });
    setShowDownloads(prev => !prev);
  }, [tmdbId, isSeries, selectedSeason]);

  const handleCopyLink = () => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(window.location.href)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => undefined);
  };

  const jumpTo = (id: string) => {
    containerRef.current?.querySelector(`#${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const isModal = detailViewType === 'Modal' && !isMobile;

  const renderDownloads = () => (
    <AnimatePresence>
      {showDownloads && (
        <motion.div
          initial={{ opacity: 0, y: 8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.97 }}
          className="details-glass absolute right-0 top-12 z-[80] max-h-[60vh] w-64 overflow-y-auto rounded-2xl p-2"
        >
          {downloads.length === 0 ? (
            <p className="px-3 py-4 text-center text-xs text-white/45">No downloads available.</p>
          ) : downloads.map((item, index) => (
            <a
              key={index}
              href={item.url || item.link}
              download
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-xl px-3 py-2.5 transition-colors hover:bg-white/10"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">{item.quality || item.label || 'Download'}</span>
                {item.size && <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white/55">{item.size}</span>}
              </div>
              {item.source && <p className="mt-1 text-[11px] text-white/40">{item.source}</p>}
            </a>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );

  const renderContent = (compact: boolean) => (
    <div className="relative">
      {/* Backdrop */}
      <div className={`relative w-full overflow-hidden ${compact ? 'h-[190px] md:h-[230px]' : 'h-[46vh] min-h-[340px] md:h-[54vh]'}`}>
        <div className="details-backdrop absolute inset-0">
          {backdropUrl && (
            <img src={backdropUrl} alt="" className="h-full w-full object-cover object-top" />
          )}
        </div>
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(80% 55% at 12% 10%, color-mix(in srgb, var(--fluid-theme, #8B5CF6) 20%, transparent), transparent 72%)`,
          }}
        />
      </div>

      <div className={`relative z-10 ${compact ? '-mt-16 px-5 md:px-8' : '-mt-20 px-6 md:-mt-28 md:px-14 lg:px-20'} pb-14`}>
        <div className="mx-auto max-w-6xl">
          <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_310px]">
            <div className="min-w-0">
              <p className="details-eyebrow text-[10px] font-bold uppercase">
                {isSeries ? 'Series / Flixora Selection' : 'Film / Flixora Selection'}
              </p>

              <div className="mt-2 min-h-[48px] md:min-h-[76px]">
                {loadingLogo || !useImageLogos ? (
                  <h1 className="details-title max-w-3xl text-4xl font-bold leading-[0.98] text-white md:text-6xl">
                    {initialMovie.title}
                  </h1>
                ) : logoPath ? (
                  <img
                    src={imageUrl(logoPath, 'original')}
                    alt={initialMovie.title}
                    className="max-h-20 max-w-[90%] object-contain object-left drop-shadow-2xl md:max-h-28"
                  />
                ) : (
                  <h1 className="details-title max-w-3xl text-4xl font-bold leading-[0.98] text-white md:text-6xl">
                    {initialMovie.title}
                  </h1>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-white/70">
                <span className="font-semibold text-white/90">{initialMovie.year}</span>
                <span className="text-white/20">•</span>
                <span>{formatRuntime(runtime)}</span>
                <span className="text-white/20">•</span>
                <span className="rounded-md border border-white/25 px-2 py-0.5 text-[11px] font-bold text-white/80">{ratingLabel}</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-white/90">
                  <Star size={15} className="text-yellow-400" fill="currentColor" />
                  {initialMovie.rating || '—'}
                </span>
                {loadingDetails ? (
                  <span className="h-4 w-40 animate-pulse rounded bg-white/10" />
                ) : details?.genres?.slice(0, 3).map((genre: any, index: number) => (
                  <React.Fragment key={genre.id}>
                    <span className="text-white/20">•</span>
                    <span>{genre.name}</span>
                    {index < 2 && null}
                  </React.Fragment>
                ))}
              </div>

              {/* Actions stay above the fold — the synopsis follows below. */}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => onPlay()}
                  className="theme-btn-primary group flex h-12 items-center gap-2.5 rounded-full px-7 text-sm font-bold shadow-xl shadow-black/40 transition-transform hover:scale-[1.03] active:scale-95 md:h-14 md:px-9 md:text-base"
                >
                  <Play size={19} fill="currentColor" className="transition-transform group-hover:scale-110" />
                  Play now
                </button>

                {trailers.length > 0 && (
                  <button
                    onClick={() => setActiveTrailer(trailers[0].key)}
                    className="liquid-glass-pill flex h-12 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white transition-transform hover:scale-[1.03] active:scale-95 md:h-14"
                  >
                    <Play size={16} />
                    Trailer
                  </button>
                )}

                <div ref={addToListRef} className="relative">
                  <button
                    onClick={() => setIsAddToListOpen(prev => !prev)}
                    className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-full text-white transition-transform hover:scale-105 active:scale-95 md:h-14 md:w-14"
                    aria-label={isInWatchlist ? 'In watchlist' : 'Add to list'}
                  >
                    {isInWatchlist ? <Check size={21} className="text-green-400" /> : <Plus size={21} />}
                  </button>
                  <AddToListMenu
                    movie={initialMovie}
                    isOpen={isAddToListOpen}
                    onClose={() => setIsAddToListOpen(false)}
                    placement="top"
                  />
                </div>

                <div ref={downloadRef} className="relative">
                  <button
                    onClick={handleFetchDownloads}
                    className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-full text-white transition-transform hover:scale-105 active:scale-95 md:h-14 md:w-14"
                    aria-label="Downloads"
                  >
                    <DownloadCloud size={20} />
                  </button>
                  {renderDownloads()}
                </div>

                <button
                  onClick={handleCopyLink}
                  className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-full text-white transition-transform hover:scale-105 active:scale-95 md:h-14 md:w-14"
                  aria-label="Copy link"
                >
                  {copied ? <Check size={19} className="text-green-400" /> : <Copy size={18} />}
                </button>
              </div>

              <div className="mt-6 max-w-2xl">
                <p className={`text-sm leading-relaxed text-white/65 md:text-base ${synopsisExpanded ? '' : 'line-clamp-3'}`}>
                  {loadingDetails ? 'Loading story details…' : details?.overview || initialMovie.description}
                </p>
                {(details?.overview || initialMovie.description || '').length > 220 && (
                  <button
                    onClick={() => setSynopsisExpanded(prev => !prev)}
                    className="mt-2 text-xs font-bold uppercase tracking-wider text-white/45 transition-colors hover:text-white"
                  >
                    {synopsisExpanded ? 'Show less' : 'Read more'}
                  </button>
                )}
              </div>

              <div className="mt-6 flex flex-wrap gap-2">
                {[
                  { id: 'details-episodes', label: 'Episodes', show: isSeries },
                  { id: 'details-cast', label: 'Cast' },
                  { id: 'details-trailers', label: 'Trailers', show: trailers.length > 0 },
                  { id: 'details-similar', label: 'More Like This' },
                ].filter(item => item.show !== false).map(item => (
                  <button
                    key={item.id}
                    onClick={() => jumpTo(item.id)}
                    className="details-nav-pill rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-white/55"
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {!compact && (
                <div className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-xs text-white/40">
                  {director && <span>Directed by <span className="text-white/75">{director}</span></span>}
                  {studio && <span>Studio <span className="text-white/75">{studio}</span></span>}
                  {network && <span>Network <span className="text-white/75">{network}</span></span>}
                </div>
              )}
            </div>

            {!compact && (
              <aside className="details-glass rounded-[28px] p-6">
                <p className="mb-5 text-[10px] font-bold uppercase tracking-[0.2em] text-white/35">Title facts</p>
                <div className="space-y-4">
                  <Fact label="Runtime" value={formatRuntime(runtime) || '—'} />
                  <Fact label="Language" value={(details?.original_language || 'en').toUpperCase()} />
                  <Fact label="Released" value={releaseDate ? new Date(releaseDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—'} />
                  {runtime > 0 && <Fact label="Ends" value={getEndTime(runtime)} />}
                  {details?.budget > 0 && <Fact label="Budget" value={formatCurrency(details.budget)} />}
                  {details?.revenue > 0 && <Fact label="Revenue" value={formatCurrency(details.revenue)} />}
                  {director && <Fact label="Director" value={director} />}
                  {collection && (
                    <div className="flex items-center gap-2 pt-1 text-xs font-semibold text-white/60">
                      <Info size={14} className="shrink-0 text-white/30" />
                      <span className="truncate">{collection}</span>
                    </div>
                  )}
                </div>
              </aside>
            )}
          </div>

          <AdsterraResponsiveLeaderboard />
          <AdsterraNativeBanner className="mt-6 !px-0" />
          <div className="my-6 flex flex-wrap items-center justify-center gap-6">
            <AdsterraBanner adKey="684829c703fb8b39d521e58c92e96c45" width={300} height={250} />
            <AdsterraBanner adKey="f6f3d1496a245c84130905c8583f5d2c" width={160} height={300} />
            <AdsterraBanner adKey="b2fa6a816ec24d7ef7c5cbd5d5ebb3eb" width={160} height={600} className="hidden lg:flex" />
          </div>
          <div className="hidden sm:flex justify-center my-4">
            <AdsterraBanner adKey="7d8a0b9a5436872e3e10f0d2869118b3" width={468} height={60} />
          </div>
          <div className="flex flex-wrap justify-center gap-3 my-4">
            <a
              href={SMARTLINK_DIRECTYP}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold uppercase tracking-wider text-white transition"
            >
              Fast Mirror Server
            </a>
            <a
              href={SMARTLINK_ASIAFILM}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold uppercase tracking-wider text-white transition"
            >
              HD Backup Stream
            </a>
          </div>

          {/* Episodes */}
          {isSeries && (
            <section id="details-episodes" className="details-section mt-14 scroll-mt-24">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
                <SectionTitle eyebrow="Keep watching" title={`Season ${selectedSeason}`} subtitle={`${episodes.length} episodes available`} />
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setEpisodeSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
                    className="liquid-glass-pill flex h-10 items-center gap-2 rounded-full px-4 text-xs font-semibold text-white/75 transition-colors hover:text-white"
                  >
                    <ArrowUpDown size={14} />
                    {episodeSortOrder === 'asc' ? 'Oldest first' : 'Newest first'}
                  </button>
                  <div ref={seasonRef} className="relative">
                    <button
                      onClick={() => setSeasonOpen(prev => !prev)}
                      className="liquid-glass-pill flex h-10 items-center gap-2 rounded-full px-4 text-xs font-semibold text-white/75 transition-colors hover:text-white"
                    >
                      Season {selectedSeason}
                      <ChevronDown size={14} className={`transition-transform ${seasonOpen ? 'rotate-180' : ''}`} />
                    </button>
                    <AnimatePresence>
                      {seasonOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 8, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 8, scale: 0.97 }}
                          className="details-glass absolute right-0 top-12 z-[80] max-h-64 w-40 overflow-y-auto rounded-2xl p-2"
                        >
                          {Array.from({ length: seasonCount }, (_, i) => i + 1).map(season => (
                            <button
                              key={season}
                              onClick={() => {
                                setSeasonOpen(false);
                                fetchSeasonEpisodes(season);
                              }}
                              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-white/10 ${
                                season === selectedSeason ? 'font-bold text-white' : 'text-white/55'
                              }`}
                            >
                              Season {season}
                              {season === selectedSeason && <Check size={14} />}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              {loadingEpisodes ? (
                <div className="flex gap-4 overflow-hidden">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="w-[248px] flex-none animate-pulse md:w-[300px]">
                      <div className="aspect-video rounded-2xl bg-white/5" />
                      <div className="mt-3 h-4 w-2/3 rounded bg-white/5" />
                    </div>
                  ))}
                </div>
              ) : episodeViewStyle === 'Carousel' ? (
                <div className="relative">
                  {episodesRail.state.left && (
                    <button
                      onClick={() => scrollRail(episodesRail.ref, 'left')}
                      className="liquid-glass-pill absolute -left-3 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-white md:flex"
                      aria-label="Previous episodes"
                    >
                      <ArrowLeft size={18} />
                    </button>
                  )}
                  {!episodesRail.state.end && (
                    <button
                      onClick={() => scrollRail(episodesRail.ref, 'right')}
                      className="liquid-glass-pill absolute -right-3 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-white md:flex"
                      aria-label="Next episodes"
                    >
                      <ChevronRight size={18} />
                    </button>
                  )}
                  <div ref={episodesRail.ref} className="details-rail no-scrollbar flex gap-4 overflow-x-auto pb-3">
                    {visibleEpisodes.map(episode => (
                      <EpisodeCard
                        key={episode.id}
                        episode={episode}
                        onPlay={() => onPlay(selectedSeason, episode.episode_number)}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {visibleEpisodes.map((episode, index) => (
                    <EpisodeListItem
                      key={episode.id}
                      episode={episode}
                      index={index}
                      onPlay={() => onPlay(selectedSeason, episode.episode_number)}
                    />
                  ))}
                </div>
              )}

              {sortedEpisodes.length > 24 && (
                <button
                  onClick={() => setShowAllEpisodes(prev => !prev)}
                  className="mt-5 rounded-full border border-white/12 bg-white/[0.04] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white/55 transition-colors hover:border-white/30 hover:text-white"
                >
                  {showAllEpisodes ? 'Show first 24' : `Show all ${sortedEpisodes.length} episodes`}
                </button>
              )}
            </section>
          )}

          {/* Cast */}
          {cast.length > 0 && (
            <section id="details-cast" className="details-section mt-14 scroll-mt-24">
              <div className="mb-5">
                <SectionTitle eyebrow="The people" title="Cast & Crew" />
              </div>
              <div ref={castRail.ref} className="details-rail no-scrollbar flex gap-5 overflow-x-auto pb-3">
                {cast.map(member => (
                  <div key={member.id} className="w-24 flex-none text-center md:w-28">
                    <div className="mx-auto h-20 w-20 overflow-hidden rounded-full border border-white/15 transition-colors duration-300 hover:border-white/45 md:h-24 md:w-24">
                      <img src={member.image} alt={member.name} loading="lazy" className="h-full w-full object-cover" />
                    </div>
                    <p className="mt-2.5 line-clamp-2 text-xs font-semibold text-white/85">{member.name}</p>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-white/40">{member.character}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Trailers */}
          {trailers.length > 0 && (
            <section id="details-trailers" className="details-section mt-14 scroll-mt-24">
              <div className="mb-5">
                <SectionTitle eyebrow="Watch first" title="Trailers & Clips" />
              </div>
              <div ref={trailerRail.ref} className="details-rail no-scrollbar flex gap-4 overflow-x-auto pb-3">
                {trailers.map(video => (
                  <button
                    key={video.id}
                    onClick={() => setActiveTrailer(video.key)}
                    className="details-card group w-[260px] flex-none overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] text-left md:w-[340px]"
                  >
                    <div className="relative aspect-video">
                      <img
                        src={`https://img.youtube.com/vi/${video.key}/mqdefault.jpg`}
                        alt={video.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/25 transition-colors group-hover:bg-black/10">
                        <span className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-full text-white">
                          <Play size={18} fill="currentColor" className="ml-0.5" />
                        </span>
                      </span>
                    </div>
                    <div className="p-3.5">
                      <p className="line-clamp-1 text-sm font-bold text-white">{video.name}</p>
                      <p className="mt-1 text-[11px] uppercase tracking-wider text-white/35">{video.type}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Recommendations */}
          {recommendations.length > 0 && (
            <section id="details-similar" className="details-section mt-14 scroll-mt-24">
              <div className="mb-5">
                <SectionTitle eyebrow="Because you watched this" title="More Like This" />
              </div>
              <div ref={recRail.ref} className="details-rail no-scrollbar flex gap-4 overflow-x-auto pb-4">
                {recommendations.map(item => (
                  <button
                    key={item.id}
                    onClick={() => onSelectMovie?.(item)}
                    className="group w-[138px] flex-none text-left md:w-[172px]"
                  >
                    <div className="details-card aspect-[2/3] overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
                      <img
                        src={imageUrl(item.poster, 'w342')}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <p className="mt-2.5 line-clamp-1 text-xs font-semibold text-white/80 group-hover:text-white">{item.title}</p>
                    <p className="mt-0.5 text-[11px] text-white/35">{item.year} · ★ {item.rating}</p>
                  </button>
                ))}
              </div>
            </section>
          )}

          <div className="mt-12 border-t border-white/[0.06] pt-6">
            <FlixoraSignature />
          </div>
        </div>
      </div>
    </div>
  );

  if (isModal) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[5000] flex items-center justify-center p-3 md:p-7"
      >
        <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.985 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="details-shell details-glass relative z-10 flex max-h-[93vh] w-full max-w-6xl flex-col overflow-hidden rounded-[28px]"
        >
          <button
            onClick={onClose}
            className="details-modal-back liquid-glass-pill absolute left-4 top-4 z-20 flex h-11 w-11 items-center justify-center rounded-full text-white transition-transform hover:scale-105 active:scale-95"
            aria-label="Close details"
          >
            <ArrowLeft size={20} strokeWidth={2.4} />
          </button>
          <div ref={containerRef} className="no-scrollbar flex-1 overflow-y-auto">
            {renderContent(true)}
          </div>
        </motion.div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="details-shell details-page-shell fixed inset-0 z-[2500] overflow-y-auto"
    >
      <div ref={containerRef} className="no-scrollbar min-h-full">
        {renderContent(false)}
      </div>

      <AnimatePresence>
        {activeTrailer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveTrailer(null)}
            className="details-overlay fixed inset-0 z-[10001] flex items-center justify-center p-4 md:p-10"
          >
            <button
              onClick={() => setActiveTrailer(null)}
              className="absolute right-6 top-6 flex h-11 w-11 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Close trailer"
            >
              <X size={26} />
            </button>
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 12 }}
              onClick={event => event.stopPropagation()}
              className="relative w-full max-w-6xl overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl"
            >
              <div className="aspect-video w-full">
                <iframe
                  title="Trailer"
                  src={`https://www.youtube.com/embed/${activeTrailer}?autoplay=1&modestbranding=1&rel=0`}
                  className="h-full w-full border-0"
                  allow="autoplay; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default DetailsView;
