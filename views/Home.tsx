
import React, { useState, useEffect, useRef } from 'react';
import Hero from '../components/Hero';
import MovieRow from '../components/MovieRow';
import SearchResultsGrid from '../components/SearchResultsGrid';
import NetflixHome from '../components/NetflixHome';
import PrimeHome from '../components/PrimeHome';
import ContinueWatchingRow from '../components/ContinueWatchingRow';
import BecauseYouWatchedRow from '../components/BecauseYouWatchedRow';
import { Movie, ViewType, HomeSectionId } from '../types';
import { useBrand } from '../components/BrandContext';
import { useAuth } from '../components/AuthContext';
import { motion as m } from 'framer-motion';
import FilterDropdown from '../components/FilterDropdown';
import { ArrowLeft, ArrowUpRight, Sparkles, MonitorPlay, X, Search as SearchIcon, ImageOff, ChevronLeft, ChevronRight, Dices, Zap, Trophy, Laugh, Ghost, Rocket, Heart, Clapperboard, Tv } from 'lucide-react';
import { OTT_PLATFORMS } from '../constants';
import { tmdb } from '../lib/tmdb';
import { useDevice } from '../hooks/useDevice';

const MOVIE_GENRES = [
  { id: '', name: 'All Genres' },
  { id: '28', name: 'Action' },
  { id: '12', name: 'Adventure' },
  { id: '16', name: 'Animation' },
  { id: '35', name: 'Comedy' },
  { id: '80', name: 'Crime' },
  { id: '99', name: 'Documentary' },
  { id: '18', name: 'Drama' },
  { id: '10751', name: 'Family' },
  { id: '14', name: 'Fantasy' },
  { id: '36', name: 'History' },
  { id: '27', name: 'Horror' },
  { id: '10402', name: 'Music' },
  { id: '9648', name: 'Mystery' },
  { id: '10749', name: 'Romance' },
  { id: '878', name: 'Science Fiction' },
  { id: '10770', name: 'TV Movie' },
  { id: '53', name: 'Thriller' },
  { id: '10752', name: 'War' },
  { id: '37', name: 'Western' }
];

const TV_GENRES = [
  { id: '', name: 'All Genres' },
  { id: '10759', name: 'Action & Adventure' },
  { id: '16', name: 'Animation' },
  { id: '35', name: 'Comedy' },
  { id: '80', name: 'Crime' },
  { id: '99', name: 'Documentary' },
  { id: '18', name: 'Drama' },
  { id: '10751', name: 'Family' },
  { id: '10762', name: 'Kids' },
  { id: '9648', name: 'Mystery' },
  { id: '10763', name: 'News' },
  { id: '10764', name: 'Reality' },
  { id: '10765', name: 'Sci-Fi & Fantasy' },
  { id: '10766', name: 'Soap' },
  { id: '10767', name: 'Talk' },
  { id: '10768', name: 'War & Politics' },
  { id: '37', name: 'Western' }
];

const YEARS = [{ id: '', name: 'All Years' }, ...Array.from({ length: 78 }, (_, i) => ({ id: (2027 - i).toString(), name: (2027 - i).toString() }))];

const SORTS = [
  { id: 'popularity.desc', name: 'Popular' },
  { id: 'vote_average.desc', name: 'Top Rated' }
];

// Static, image-free category tiles. They open the same filter drawer as the
// "View All" links, so the home gets more entry points without more requests.
// Quality floors keep these lanes away from filler: a title needs both a real
// audience and a decent score before it earns a place in a curated rail.
const CURATED = { 'vote_average.gte': '6.5', 'vote_count.gte': '800' };

const MOOD_CATEGORIES = [
  { label: 'Adrenaline', kicker: 'Action', icon: Zap, gradient: 'linear-gradient(135deg, #7f1d1d, #f97316)', params: { ...CURATED, with_genres: '28', sort_by: 'popularity.desc' }, endpoint: '/discover/movie' },
  { label: 'Laugh Out Loud', kicker: 'Comedy', icon: Laugh, gradient: 'linear-gradient(135deg, #713f12, #facc15)', params: { ...CURATED, with_genres: '35', sort_by: 'popularity.desc' }, endpoint: '/discover/movie' },
  { label: 'Edge of Seat', kicker: 'Thriller', icon: Ghost, gradient: 'linear-gradient(135deg, #1e1b4b, #6366f1)', params: { ...CURATED, with_genres: '53|9648', sort_by: 'popularity.desc' }, endpoint: '/discover/movie' },
  { label: 'Award Circuit', kicker: 'Acclaimed', icon: Trophy, gradient: 'linear-gradient(135deg, #3f3f46, #d4d4d8)', params: { sort_by: 'vote_average.desc', 'vote_count.gte': '2500' }, endpoint: '/discover/movie' },
  { label: 'Beyond Earth', kicker: 'Sci-Fi', icon: Rocket, gradient: 'linear-gradient(135deg, #0c4a6e, #22d3ee)', params: { ...CURATED, with_genres: '878', sort_by: 'popularity.desc' }, endpoint: '/discover/movie' },
  { label: 'Feel Good', kicker: 'Family', icon: Heart, gradient: 'linear-gradient(135deg, #831843, #fb7185)', params: { ...CURATED, with_genres: '10751|18', sort_by: 'popularity.desc' }, endpoint: '/discover/movie' },
  { label: 'Binge Series', kicker: 'TV', icon: Tv, gradient: 'linear-gradient(135deg, #4c1d95, #a78bfa)', params: { 'vote_average.gte': '7', 'vote_count.gte': '500', sort_by: 'popularity.desc' }, endpoint: '/discover/tv' },
  { label: 'Cinema Classics', kicker: 'Movies', icon: Clapperboard, gradient: 'linear-gradient(135deg, #18181b, #f59e0b)', params: { sort_by: 'vote_average.desc', 'vote_count.gte': '2000', 'primary_release_date.lte': '2005-12-31' }, endpoint: '/discover/movie' },
];

const MoodBoard: React.FC<{ onSeeAll?: (params: Record<string, string>, label: string, endpoint?: string) => void }> = ({ onSeeAll }) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const updateScrollState = () => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updateScrollState();
    window.addEventListener('resize', updateScrollState);
    return () => window.removeEventListener('resize', updateScrollState);
  }, []);

  const scrollByAmount = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(el.clientWidth * 0.65, 420), behavior: 'smooth' });
  };

  return (
    <section className="home-row home-row-mood px-4 md:px-6 py-6">
      <div className="mb-5 flex items-end justify-between px-4 md:px-16">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/35">Find your next obsession</p>
          <h2 className="mt-1 text-2xl md:text-3xl font-bold tracking-tight text-white">Browse by Mood</h2>
        </div>
        <div className="hidden md:flex items-center gap-3">
          <span className="text-xs font-medium text-white/30">8 handpicked lanes</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollByAmount(-1)}
              disabled={!canScrollLeft}
              aria-label="Scroll moods left"
              className="w-8 h-8 rounded-full liquid-glass-pill flex items-center justify-center text-white/80 hover:text-white disabled:opacity-25 disabled:cursor-default transition-all hover:scale-105 active:scale-95"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => scrollByAmount(1)}
              disabled={!canScrollRight}
              aria-label="Scroll moods right"
              className="w-8 h-8 rounded-full liquid-glass-pill flex items-center justify-center text-white/80 hover:text-white disabled:opacity-25 disabled:cursor-default transition-all hover:scale-105 active:scale-95"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      <div className="relative group/mood">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollByAmount(-1)}
            aria-label="Scroll moods left"
            className="hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full liquid-glass-pill items-center justify-center text-white/90 hover:text-white shadow-xl transition-all hover:scale-105 active:scale-95 opacity-90 hover:opacity-100"
          >
            <ChevronLeft size={20} />
          </button>
        )}

        <div
          ref={scrollerRef}
          onScroll={updateScrollState}
          className="no-scrollbar flex gap-3 overflow-x-auto px-4 py-5 -my-3 md:px-16 scroll-smooth"
        >
          {MOOD_CATEGORIES.map((category) => {
            const Icon = category.icon;
            return (
              <button
                key={category.label}
                onClick={() => onSeeAll?.(category.params, category.label, category.endpoint)}
                className="mood-tile group relative flex h-[112px] w-[190px] flex-none flex-col justify-between overflow-hidden rounded-2xl p-4 text-left md:h-[124px] md:w-[210px]"
                style={{ backgroundImage: category.gradient }}
              >
                <div className="flex items-start justify-between">
                  <Icon size={22} className="text-white/90" />
                  <ArrowUpRight size={16} className="text-white/50 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/55">{category.kicker}</p>
                  <p className="mt-0.5 text-sm font-bold text-white">{category.label}</p>
                </div>
              </button>
            );
          })}
        </div>

        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollByAmount(1)}
            aria-label="Scroll moods right"
            className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full liquid-glass-pill items-center justify-center text-white/90 hover:text-white shadow-xl transition-all hover:scale-105 active:scale-95 opacity-90 hover:opacity-100"
          >
            <ChevronRight size={20} />
          </button>
        )}
      </div>
    </section>
  );
};

const PROVIDERS = [
  { id: '', name: 'All Providers', logo: null },
  { id: '8', name: 'Netflix', logo: 'https://i.ibb.co/KSRPTsT/netflix.png' },
  { id: '119', name: 'Prime Video', logo: 'https://i.ibb.co/HfHqgPfM/primevideo.png' },
  { id: '237', name: 'SonyLIV', logo: 'https://i.ibb.co/fzwjGr86/sony-liv.png' },
  { id: '309', name: 'Zee5', logo: 'https://i.ibb.co/xQP3fPG/zee5.png' }
];

const TV_PROVIDERS = [
  { id: '', name: 'All Providers', logo: null },
  { id: '8', name: 'Netflix', logo: 'https://i.ibb.co/KSRPTsT/netflix.png' },
  { id: '119', name: 'Prime Video', logo: 'https://i.ibb.co/HfHqgPfM/primevideo.png' },
  { id: '237', name: 'SonyLIV', logo: 'https://i.ibb.co/fzwjGr86/sony-liv.png' },
  { id: '309', name: 'Zee5', logo: 'https://i.ibb.co/xQP3fPG/zee5.png' }
];

export const useOutsideClick = (ref: React.RefObject<HTMLElement>, callback: () => void) => {
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        callback();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [ref, callback]);
};

// ... inside Home below useDevice ...


const motion = m as any;

interface HomeProps {
  movies: Movie[];
  viewType?: ViewType;
  onPlay: (m: Movie, s?: number, e?: number) => void;
  onSelect: (m: Movie) => void;
  onRate: (id: number, rating: number) => void;
  isCategoryView?: boolean;
  onSeeAll?: (params: Record<string, string>, label: string, endpoint?: string) => void;
  currentParams?: Record<string, string> | null;
  activeCategoryLabel?: string | null;
  onClearSearch?: () => void;
}

// Map OTT platform ID to TMDB provider IDs and their default primary regions
const BRAND_IDS = {
  Netflix: 8,
  PrimeVideo: 119,
  Hulu: 15,
  AppleTVPlus: 350,
  SonyLIV: 237,
  Zee5: 309,
  DisneyPlus: 337
};

const Home: React.FC<HomeProps> = ({ movies, viewType = 'Home', onPlay, onSelect, onRate, isCategoryView = false, onSeeAll, currentParams, activeCategoryLabel, onClearSearch }) => {
  const { brand, setBrand, config, homeSections, hideWatchedContent } = useBrand();
  const { continueWatching, recentlyWatched } = useAuth();
  const { isTV } = useDevice();
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [filterGenre, setFilterGenre] = useState<string>('');
  const [filterYear, setFilterYear] = useState<string>('');
  const [filterSort, setFilterSort] = useState<string>('popularity.desc');
  const [filterProvider, setFilterProvider] = useState<string>('');
  
  const [isRandomizing, setIsRandomizing] = useState(false);

  const genreDropdownRef = useRef<HTMLDivElement>(null);
  const yearDropdownRef = useRef<HTMLDivElement>(null);
  const sortDropdownRef = useRef<HTMLDivElement>(null);
  const providerDropdownRef = useRef<HTMLDivElement>(null);

  useOutsideClick(genreDropdownRef, () => activeDropdown === 'genre' && setActiveDropdown(null));
  useOutsideClick(yearDropdownRef, () => activeDropdown === 'year' && setActiveDropdown(null));
  useOutsideClick(sortDropdownRef, () => activeDropdown === 'sort' && setActiveDropdown(null));
  useOutsideClick(providerDropdownRef, () => activeDropdown === 'provider' && setActiveDropdown(null));

  useEffect(() => {
    // Reset filters on view type change
    setFilterGenre('');
    setFilterYear('');
    setFilterSort('popularity.desc');
    setFilterProvider('');
    setActiveDropdown(null);
  }, [viewType]);

  // Generate fetch params based on selected filters
  const filterParams = React.useMemo(() => {
    const isAnime = viewType === 'Anime';
    const params: Record<string, string> = {
      sort_by: filterSort,
      type: viewType === 'Movies' ? 'movie' : 'tv',
      // Keep discovery lanes curated instead of letting filler float to the top.
      'vote_count.gte': isAnime ? '150' : '500',
      'vote_average.gte': isAnime ? '6.5' : '6'
    };
    if (isAnime) {
      const genre = filterGenre && filterGenre !== '16' ? filterGenre : '';
      params.with_genres = genre ? `16,${genre}` : '16';
      params.with_original_language = 'ja';
    } else if (filterGenre) {
      params.with_genres = filterGenre;
    }
    if (filterSort === 'vote_average.desc') {
      params['vote_count.gte'] = isAnime ? '250' : '1000';
    }
    if (filterYear) {
      if (viewType === 'Movies') params.primary_release_year = filterYear;
      else params.first_air_date_year = filterYear;
    }
    if (filterProvider) {
      params.with_watch_providers = filterProvider;
      const usProviders = ['15', '350'];
      params.watch_region = usProviders.includes(filterProvider) ? 'US' : 'IN';
      params.watch_monetization_types = 'flatrate';
    }
    return params;
  }, [filterSort, viewType, filterGenre, filterYear, filterProvider]);

  const handleRandomize = async () => {
    if (isRandomizing) return;
    setIsRandomizing(true);
    try {
      const type = viewType === 'Movies' ? 'movie' : 'tv';
      const randomPage = Math.floor(Math.random() * (viewType === 'Anime' ? 20 : 50)) + 1;

      const queryParams: Record<string, string> = {
        sort_by: 'popularity.desc',
        page: randomPage.toString(),
      };
      if (viewType === 'Anime') {
        queryParams.with_genres = '16';
        queryParams.with_original_language = 'ja';
      }

      const data = await tmdb.fetch(`/discover/${type}`, queryParams);

      if (data && data.results && data.results.length > 0) {
        const randomItem = data.results[Math.floor(Math.random() * data.results.length)];
        const movie: Movie = {
          id: randomItem.id,
          tmdb_id: randomItem.id,
          title: randomItem.title || randomItem.name || 'Untitled',
          poster: randomItem.poster_path || '',
          backdrop: randomItem.backdrop_path || '',
          rating: Number(randomItem.vote_average?.toFixed(1)) || 0,
          year: (randomItem.release_date || randomItem.first_air_date || '').split('-')[0] || 'N/A',
          type: type === 'tv' ? 'TV Show' : 'Movie',
          description: randomItem.overview || '',
          genres: [],
          votes: randomItem.vote_count || 0
        };
        setTimeout(() => {
          setIsRandomizing(false);
          onSelect(movie);
        }, 800);
      } else {
        setIsRandomizing(false);
      }
    } catch (e) {
      console.error("Failed to fetch random item", e);
      setIsRandomizing(false);
    }
  };

  const currentGenres = viewType === 'Movies' ? MOVIE_GENRES : TV_GENRES;
  
  // Scroll to top when search or brand changes
  useEffect(() => {
    if (isCategoryView || brand !== 'Default') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [brand, isCategoryView]);

  const handleBackToFlixora = () => {
    setBrand('Default');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderOrderedHomeRows = () => {
    const hasWatched = continueWatching.length > 0 || recentlyWatched.length > 0;
    const today = new Date().toISOString().split('T')[0];
    const weekAhead = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const recentDate = new Date(Date.now() - 75 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const sections: Record<HomeSectionId, () => React.ReactNode> = {
      continueWatching: () => (
        hasWatched ? (
          <>
            <ContinueWatchingRow onPlay={onPlay} onSelect={onSelect} />
            {recentlyWatched.length > 0 && !hideWatchedContent && (
              <BecauseYouWatchedRow movie={recentlyWatched[0]} history={recentlyWatched} onSelect={onSelect} />
            )}
          </>
        ) : null
      ),
      moodBoard: () => <MoodBoard onSeeAll={onSeeAll} />,
      pickedForYou: () => (
        <MovieRow
          id="picked-for-you"
          title="Picked for You"
          eyebrow="Handpicked tonight"
          endpoint="/discover/movie"
          params={{ sort_by: 'vote_average.desc', 'vote_count.gte': '1000', 'vote_average.gte': '7' }}
          onSelect={onSelect}
          onRate={onRate}
          onSeeAll={(p, l) => onSeeAll?.(p, l || 'Picked for You', '/discover/movie')}
        />
      ),
      upcomingEpisodes: () => (
        <MovieRow
          id="airing-this-week"
          title="Airing This Week"
          endpoint="/discover/tv"
          params={{ 'air_date.gte': today, 'air_date.lte': weekAhead, sort_by: 'popularity.desc' }}
          onSelect={onSelect}
          onRate={onRate}
          onSeeAll={(p, l) => onSeeAll?.(p, l || 'Airing This Week', '/discover/tv')}
        />
      ),
      recommendedForYou: () => (
        recentlyWatched.length > 0 && !hideWatchedContent ? (
          <BecauseYouWatchedRow movie={recentlyWatched[0]} history={recentlyWatched} onSelect={onSelect} />
        ) : (
          <MovieRow
            id="recommended-for-you"
            title="Recommended for You"
            endpoint="/discover/movie"
            params={{ with_genres: '18|35', sort_by: 'popularity.desc' }}
            onSelect={onSelect}
            onRate={onRate}
            onSeeAll={(p, l) => onSeeAll?.(p, l || 'Recommended for You', '/discover/movie')}
          />
        )
      ),
      trendingMovies: () => (
        <MovieRow
          id="trending-movies"
          title="Trending Movies"
          eyebrow="Everyone is watching"
          endpoint="/trending/movie/week"
          onSelect={onSelect}
          onRate={onRate}
          onSeeAll={(p, l) => onSeeAll?.(p, l || 'Trending Movies', '/trending/movie/week')}
        />
      ),
      top10: () => (
        <MovieRow
          id="flixora-top-10"
          title="Flixora Top 10"
          eyebrow="Ranked this week"
          variant="ranked"
          endpoint="/trending/all/week"
          params={{ 'vote_average.gte': '6.5', 'vote_count.gte': '100' }}
          onSelect={onSelect}
          onRate={onRate}
          onSeeAll={(p, l) => onSeeAll?.(p, l || 'Flixora Top 10', '/trending/all/week')}
        />
      ),
      trendingSeries: () => (
        <MovieRow
          id="trending-series"
          title="Trending Series"
          eyebrow="Your next binge"
          variant="landscape"
          endpoint="/trending/tv/week"
          onSelect={onSelect}
          onRate={onRate}
          onSeeAll={(p, l) => onSeeAll?.(p, l || 'Trending Series', '/trending/tv/week')}
        />
      ),
      newReleases: () => (
        <MovieRow
          id="new-releases"
          title="Fresh Releases"
          eyebrow="New on the scene"
          variant="landscape"
          endpoint="/discover/movie"
          params={{ 'primary_release_date.gte': recentDate, sort_by: 'popularity.desc', 'vote_average.gte': '6', 'vote_count.gte': '300' }}
          onSelect={onSelect}
          onRate={onRate}
          onSeeAll={(p, l) => onSeeAll?.(p, l || 'Fresh Releases', '/discover/movie')}
        />
      ),
      awardWinners: () => (
        <MovieRow
          id="award-winners"
          title="Award Winners"
          eyebrow="The respected ones"
          endpoint="/discover/movie"
          params={{ sort_by: 'vote_average.desc', 'vote_count.gte': '2500' }}
          onSelect={onSelect}
          onRate={onRate}
          onSeeAll={(p, l) => onSeeAll?.(p, l || 'Award Winners', '/discover/movie')}
        />
      ),
      familyFavorites: () => (
        <MovieRow
          id="family-favorites"
          title="Family Favorites"
          eyebrow="Watch together"
          variant="landscape"
          endpoint="/discover/movie"
          params={{ with_genres: '10751', sort_by: 'popularity.desc' }}
          onSelect={onSelect}
          onRate={onRate}
          onSeeAll={(p, l) => onSeeAll?.(p, l || 'Family Favorites', '/discover/movie')}
        />
      ),
      thrillerFix: () => (
        <MovieRow
          id="thriller-fix"
          title="Thriller Fix"
          eyebrow="Turn the lights off"
          endpoint="/discover/movie"
          params={{ with_genres: '53|9648', sort_by: 'popularity.desc' }}
          onSelect={onSelect}
          onRate={onRate}
          onSeeAll={(p, l) => onSeeAll?.(p, l || 'Thriller Fix', '/discover/movie')}
        />
      ),
      documentaries: () => (
        <MovieRow
          id="documentaries"
          title="Documentaries"
          eyebrow="True stories"
          variant="landscape"
          endpoint="/discover/movie"
          params={{ with_genres: '99', sort_by: 'popularity.desc' }}
          onSelect={onSelect}
          onRate={onRate}
          onSeeAll={(p, l) => onSeeAll?.(p, l || 'Documentaries', '/discover/movie')}
        />
      ),
      kDramaWave: () => (
        <MovieRow
          id="k-drama-wave"
          title="K-Drama Wave"
          eyebrow="Korean stories"
          variant="landscape"
          endpoint="/discover/tv"
          params={{ with_original_language: 'ko', sort_by: 'popularity.desc' }}
          onSelect={onSelect}
          onRate={onRate}
          onSeeAll={(p, l) => onSeeAll?.(p, l || 'K-Drama Wave', '/discover/tv')}
        />
      ),
      topRated: () => (
        <MovieRow
          id="top-rated"
          title="Critically Acclaimed"
          endpoint="/discover/movie"
          params={{ sort_by: 'vote_average.desc', 'vote_count.gte': '1000' }}
          onSelect={onSelect}
          onRate={onRate}
          onSeeAll={(p, l) => onSeeAll?.(p, l || 'Critically Acclaimed', '/discover/movie')}
        />
      ),
      hiddenGems: () => (
        <MovieRow
          id="hidden-gems"
          title="Hidden Gems"
          eyebrow="Worth finding"
          endpoint="/discover/movie"
          params={{ sort_by: 'popularity.asc', 'vote_average.gte': '6.5', 'vote_count.gte': '200' }}
          onSelect={onSelect}
          onRate={onRate}
          onSeeAll={(p, l) => onSeeAll?.(p, l || 'Hidden Gems', '/discover/movie')}
        />
      ),
      animeSpotlight: () => (
        <MovieRow
          id="anime-spotlight"
          title="Anime Spotlight"
          eyebrow="From Japan"
          endpoint="/discover/tv"
          params={{ with_genres: '16', with_original_language: 'ja', sort_by: 'popularity.desc', 'vote_average.gte': '6.5', 'vote_count.gte': '150' }}
          onSelect={onSelect}
          onRate={onRate}
          onSeeAll={(p, l) => onSeeAll?.(p, l || 'Anime Spotlight', '/discover/tv')}
        />
      ),
      indianCinema: () => (
        <MovieRow
          id="indian-cinema"
          title="Indian Cinema"
          endpoint="/discover/movie"
          params={{ with_original_language: 'hi|ta|te|ml|kn', 'primary_release_date.gte': today, sort_by: 'popularity.desc' }}
          onSelect={onSelect}
          onRate={onRate}
          onSeeAll={(p, l) => onSeeAll?.(p, l || 'Indian Cinema', '/discover/movie')}
        />
      ),
      genreCollections: () => (
        <MovieRow
          id="genre-collections"
          title="Genre Collections"
          endpoint="/discover/movie"
          params={{ with_genres: '28|12|878', sort_by: 'popularity.desc' }}
          onSelect={onSelect}
          onRate={onRate}
          onSeeAll={(p, l) => onSeeAll?.(p, l || 'Genre Collections', '/discover/movie')}
        />
      ),
    };

    return (
      <div className="space-y-4 pb-16">
        {homeSections
          .filter((section) => section.enabled)
          .map((section, index) => (
            <div
              key={section.id}
              className="home-row-wrapper"
              style={{ animationDelay: `${Math.min(index * 55, 300)}ms` }}
            >
              {sections[section.id]?.()}
            </div>
          ))}
      </div>
    );
  };

  const getCustomRows = () => {
    // Category View / Search Results
    return (
      <div className="space-y-4">
        <SearchResultsGrid initialMovies={movies} params={currentParams || null} onSelectMovie={onSelect} />
      </div>
    );
  };

  if (brand === 'Netflix') {
    return <NetflixHome movies={movies} onPlay={onPlay} onSelect={onSelect} />;
  }

  if (brand === 'Prime') {
    return <PrimeHome movies={movies} onPlay={onPlay} onSelect={onSelect} />;
  }

  if (brand !== 'Default') {
    const platform = OTT_PLATFORMS.find(p => p.id === brand);
    const providerKey = brand === 'Disney+' ? 'DisneyPlus' : brand === 'AppleTV' ? 'AppleTVPlus' : brand === 'Prime' ? 'PrimeVideo' : brand;
    const providerId = (BRAND_IDS as Record<string, number>)[providerKey] || 8;
    const watchRegion = ['AppleTV', 'Disney+'].includes(brand) ? 'US' : 'IN';

    return (
      <div className="min-h-screen pt-24 md:pt-32 pb-16 relative">
        <div className="px-6 md:px-16 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className="w-14 h-14 rounded-2xl bg-[#141414] border border-white/15 flex items-center justify-center overflow-hidden shadow-xl"
              style={{ boxShadow: `0 0 28px ${platform?.color || config.primary}33` }}
            >
              {platform?.logo && platform.logo.startsWith('http') ? (
                <img src={platform.logo} alt={platform.name} className="w-full h-full object-contain p-1.5" />
              ) : (
                <MonitorPlay size={26} style={{ color: platform?.color || config.primary }} />
              )}
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-[0.25em] text-white/40">Platform Hub</span>
              <h1 className="text-3xl md:text-5xl font-[1000] text-white uppercase tracking-tighter leading-none">
                {platform?.name || brand}
              </h1>
            </div>
          </div>
          <button
            onClick={handleBackToFlixora}
            className="self-start md:self-auto px-5 py-2.5 bg-white/10 hover:bg-white text-white hover:text-black border border-white/15 rounded-full font-bold text-xs uppercase tracking-widest transition-all flex items-center gap-2"
          >
            <ArrowLeft size={14} /> Back to Flixora
          </button>
        </div>

        <div className="space-y-4">
          <MovieRow
            title={`Trending Movies on ${platform?.name || brand}`}
            endpoint="/discover/movie"
            params={{ with_watch_providers: String(providerId), watch_region: watchRegion, watch_monetization_types: 'flatrate', sort_by: 'popularity.desc' }}
            onSelect={onSelect}
            onRate={onRate}
            onSeeAll={(p, l) => onSeeAll?.(p, l || `Movies on ${platform?.name || brand}`, '/discover/movie')}
          />
          <MovieRow
            title={`Popular Series on ${platform?.name || brand}`}
            endpoint="/discover/tv"
            params={{ with_watch_providers: String(providerId), watch_region: watchRegion, watch_monetization_types: 'flatrate', sort_by: 'popularity.desc' }}
            onSelect={onSelect}
            onRate={onRate}
            onSeeAll={(p, l) => onSeeAll?.(p, l || `Series on ${platform?.name || brand}`, '/discover/tv')}
          />
          <MovieRow
            title={`Top Rated on ${platform?.name || brand}`}
            endpoint="/discover/movie"
            params={{ with_watch_providers: String(providerId), watch_region: watchRegion, watch_monetization_types: 'flatrate', sort_by: 'vote_average.desc', 'vote_count.gte': '200' }}
            onSelect={onSelect}
            onRate={onRate}
            onSeeAll={(p, l) => onSeeAll?.(p, l || `Top Rated on ${platform?.name || brand}`, '/discover/movie')}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`pb-2 min-h-screen bg-transparent relative`}>
      {isCategoryView ? (
        <div className="relative pt-28 md:pt-44 px-4 md:px-16 mb-4 md:mb-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="will-change-[transform,opacity]"
          >
            <h2 className="text-4xl md:text-5xl font-[1000] uppercase tracking-tighter text-white leading-none">
              {activeCategoryLabel?.startsWith('Search: ') ? (
                <div className="flex flex-col gap-2">
                  <span className="text-xl md:text-2xl opacity-30 tracking-tight font-bold">Search Results for</span>
                  <span className="bg-gradient-to-r from-white via-white to-purple-500 bg-clip-text text-transparent drop-shadow-2xl">
                    "{activeCategoryLabel.replace('Search: ', '')}"
                  </span>
                </div>
              ) : (
                <span className="bg-gradient-to-r from-white via-white to-white/60 bg-clip-text text-transparent drop-shadow-2xl">
                  {activeCategoryLabel || 'Universe'}
                </span>
              )}
            </h2>
          </motion.div>
        </div>
      ) : (viewType === 'Movies' || viewType === 'TV Shows' || viewType === 'Anime') ? (
        <div className="relative pt-28 md:pt-40 px-4 md:px-16 mb-2 md:mb-6 flex flex-col md:flex-row md:items-end justify-between gap-3 md:gap-6">
          {/* Header left */}
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="will-change-[transform,opacity]"
          >
            <div className="flex flex-col gap-1">
              <h1 className="text-4xl md:text-7xl font-[1000] uppercase tracking-tighter text-white leading-none whitespace-nowrap">
                {viewType === 'Movies' ? 'Movies' : viewType === 'Anime' ? 'Anime' : 'TV Shows'}
              </h1>
              <p className="text-xs md:text-lg font-bold text-white/60 whitespace-nowrap">
                Discover new {viewType === 'Movies' ? 'movies' : viewType === 'Anime' ? 'anime series & films' : 'TV shows'} to watch
              </p>
            </div>
          </motion.div>

          {/* Filters right */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.2, ease: "easeOut" }}
            className="flex flex-wrap items-center gap-2 md:gap-4 pb-2 relative w-full justify-start md:justify-end"
          >
            <button
              onClick={handleRandomize}
              disabled={isRandomizing}
              className={`group relative flex items-center justify-center bg-black/40 hover:bg-white/10 border border-white/10 rounded-full backdrop-blur-md transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden font-semibold text-sm text-white focus:outline-none focus:ring-2 focus:ring-white/20 h-[38px] ${
                isRandomizing ? 'w-[120px]' : 'w-[38px] hover:w-[110px]'
              }`}
              title="Pick a random title"
            >
              <div className="flex items-center absolute left-0 w-[120px] px-2.5">
                {isRandomizing ? (
                  <div className="w-4 h-4 rounded-full border-2 border-white/20 border-t-white animate-spin flex-shrink-0" />
                ) : (
                  <Dices size={16} className="text-white/70 flex-shrink-0" />
                )}
                <span className={`ml-2 whitespace-nowrap transition-all duration-300 ${isRandomizing ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0'}`}>
                  {isRandomizing ? 'Finding...' : 'Random'}
                </span>
              </div>
            </button>

            {/* Genre Dropdown */}
            <div className={`relative flex-shrink-0 ${activeDropdown === 'genre' ? 'z-[100]' : 'z-10'}`} ref={genreDropdownRef}>
              <FilterDropdown
                label="All Genres"
                options={currentGenres}
                value={filterGenre}
                onChange={setFilterGenre}
                open={activeDropdown === 'genre'}
                onToggle={() => setActiveDropdown(activeDropdown === 'genre' ? null : 'genre')}
                onClose={() => setActiveDropdown(null)}
                scrollable
              />
            </div>

            {/* Year Dropdown */}
            <div className={`relative flex-shrink-0 ${activeDropdown === 'year' ? 'z-[100]' : 'z-10'}`} ref={yearDropdownRef}>
              <FilterDropdown
                label="All Years"
                options={YEARS}
                value={filterYear}
                onChange={setFilterYear}
                open={activeDropdown === 'year'}
                onToggle={() => setActiveDropdown(activeDropdown === 'year' ? null : 'year')}
                onClose={() => setActiveDropdown(null)}
                width="w-32"
                scrollable
              />
            </div>

            {/* Sort Dropdown */}
            <div className={`relative flex-shrink-0 ${activeDropdown === 'sort' ? 'z-[100]' : 'z-10'}`} ref={sortDropdownRef}>
              <FilterDropdown
                label="Popular"
                options={SORTS}
                value={filterSort}
                onChange={setFilterSort}
                open={activeDropdown === 'sort'}
                onToggle={() => setActiveDropdown(activeDropdown === 'sort' ? null : 'sort')}
                onClose={() => setActiveDropdown(null)}
                width="w-48"
                leading={<span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--fluid-theme, #8B5CF6)' }} />}
              />
            </div>

            {/* Providers Dropdown */}
            <div className={`relative flex-shrink-0 ${activeDropdown === 'provider' ? 'z-[100]' : 'z-10'}`} ref={providerDropdownRef}>
              <FilterDropdown
                label="All Providers"
                options={PROVIDERS}
                value={filterProvider}
                onChange={setFilterProvider}
                open={activeDropdown === 'provider'}
                onToggle={() => setActiveDropdown(activeDropdown === 'provider' ? null : 'provider')}
                onClose={() => setActiveDropdown(null)}
                width="w-56"
                scrollable
                leading={<MonitorPlay size={14} className="opacity-70" />}
              />
            </div>
          </motion.div>
        </div>
      ) : (
        <Hero movies={movies} onPlay={(m) => onPlay(m)} onSelect={onSelect} />
      )}
      
      <div className={`relative z-20 ${!isCategoryView && !['Movies', 'TV Shows', 'Anime'].includes(viewType) ? '-mt-4 md:-mt-6' : 'mt-0'} transition-all duration-700`}>
        <div className="space-y-0 bg-transparent">
          <div className="space-y-2 pb-4">
            {isCategoryView ? (
              <div className="animate-in fade-in slide-in-from-bottom-6 duration-700 min-h-[60vh]">
                 {movies.length > 0 ? (
                   getCustomRows()
                 ) : (
                   <div className="flex flex-col items-center justify-center py-40 gap-6 opacity-40">
                      <ImageOff size={64} className="text-white" />
                      <h2 className="text-xl md:text-2xl font-black uppercase tracking-widest">No search results found</h2>
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-center max-w-xs">Try searching for something else or browse our trending content.</p>
                   </div>
                 )}
              </div>
            ) : ['Movies', 'TV Shows', 'Anime'].includes(viewType) ? (
              <div className="animate-in fade-in slide-in-from-bottom-6 duration-700 min-h-[60vh] pt-0">
                <SearchResultsGrid initialMovies={[]} params={filterParams} onSelectMovie={onSelect} />
              </div>
            ) : (
              renderOrderedHomeRows()
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;
