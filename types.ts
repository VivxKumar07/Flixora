
export interface CastMember {
  id: number;
  name: string;
  character: string;
  image: string;
}

export interface Episode {
  id: number;
  title: string;
  runtime: string;
  description: string;
  thumbnail: string;
  progress: number;
  tmdb_id?: number;
  season_number?: number;
  episode_number?: number;
  air_date?: string;
}

export interface Movie {
  id: number;
  tmdb_id?: number;
  title: string;
  poster: string;
  backdrop: string;
  rating: number;
  votes: number;
  year: string;
  genres: string[];
  description: string;
  type: 'Movie' | 'TV Show' | 'Anime';
  release_date?: string;
  trailerUrl?: string;
  cast?: CastMember[];
  episodes?: Episode[];
}

export interface ContinueWatchingItem extends Movie {
  lastPlayedSeason?: number;
  lastPlayedEpisode?: number;
  progressPercent: number;
  timestamp: number;
}

export interface UserProfile {
  name: string;
  avatar: string;
}

export type BrandType = 'Default' | 'Netflix' | 'Disney+' | 'Prime' | 'JioCinema' | 'AppleTV' | 'SonyLIV' | 'Zee5';

export type ViewType = 'Home' | 'Details' | 'Player' | 'Movies' | 'TV Shows' | 'Anime' | 'Profiles' | 'Settings' | 'My List' | 'Dashboard';

export type FluidThemeType = 'Default' | 'Blue' | 'Teal' | 'Green' | 'Mocha' | 'Forest' | 'Red' | 'Pink' | 'Grape' | 'Gray' | 'Spark' | 'Noir';

export type CardDensityType = 'Compact' | 'Standard' | 'Cinematic';
export type CornerStyleType = 'Sharp' | 'Rounded' | 'Pill';
export type GlassIntensityType = 'Subtle' | 'Standard' | 'Frosted';
export type BgQualityType = 'Performance' | 'Balanced' | 'High';

export type PreferredQualityType = 'Auto' | '2160p' | '1080p' | '720p' | '480p';
export type SeekSecondsType = 5 | 10 | 15 | 30;
export type SubtitleLanguageType = 'English' | 'Spanish' | 'French' | 'German' | 'Hindi' | 'Arabic' | 'Off';
export type SeasonalThemeType = 'Auto' | 'Off' | 'Halloween' | 'NewYear2027';

export type HomeSectionId =
  | 'continueWatching'
  | 'moodBoard'
  | 'pickedForYou'
  | 'upcomingEpisodes'
  | 'recommendedForYou'
  | 'trendingMovies'
  | 'top10'
  | 'trendingSeries'
  | 'newReleases'
  | 'awardWinners'
  | 'familyFavorites'
  | 'thrillerFix'
  | 'documentaries'
  | 'kDramaWave'
  | 'topRated'
  | 'hiddenGems'
  | 'animeSpotlight'
  | 'indianCinema'
  | 'genreCollections';

export interface HomeSectionConfig {
  id: HomeSectionId;
  enabled: boolean;
}

export interface BrandConfig {
  primary: string;
  bg: string;
  accent: string;
  font: string;
  radius: string;
  buttonStyle: string;
}

export type AspectRatioMode = 'Fit' | 'Zoom' | 'Fixed Width' | 'Fixed Height';
