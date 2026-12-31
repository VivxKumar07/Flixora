import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from "react";
import {
  Routes,
  Route,
  useNavigate,
  useLocation,
  useSearchParams,
} from "react-router-dom";
import Navbar from "./components/Navbar";
import Home from "./views/Home";
import SplashScreen from "./components/SplashScreen";
import ActionFeedback from "./components/ActionFeedback";
import CategoryDrawer from "./components/CategoryDrawer";
import AmbientBackground from "./components/AmbientBackground";
import NewYearEffects from "./components/NewYearEffects";
import Hanging2027Balloons from "./components/Hanging2027Balloons";
import NewYearPopup from "./components/NewYearPopup";

const lazyWithRetry = <T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
) =>
  lazy(async () => {
    try {
      return await importer();
    } catch (err) {
      const key = "flixora-chunk-reload";
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, "1");
        window.location.reload();
        return new Promise<{ default: T }>(() => {});
      }
      sessionStorage.removeItem(key);
      throw err;
    }
  });

const DetailsView = lazyWithRetry(() => import("./views/DetailsView"));
const SettingsView = lazyWithRetry(() => import("./views/SettingsView"));
const MyListView = lazyWithRetry(() => import("./views/MyListView"));
const ProfilesView = lazyWithRetry(() => import("./views/ProfilesView"));
const VidlinkPlayer = lazyWithRetry(() => import("./components/VidlinkPlayer"));
const UserDashboardView = lazyWithRetry(() =>
  import("./views/UserDashboardView").then((m) => ({ default: m.UserDashboardView }))
);
import { BrandProvider, useBrand } from "./components/BrandContext";
import { AuthProvider, useAuth } from "./components/AuthContext";
import { AuthModal } from "./components/AuthModal";
import { ProfileSetupModal } from "./components/ProfileSetupModal";
import { ProfileModal } from "./components/ProfileModal";
import { ViewType, Movie } from "./types";
import { MOVIES } from "./constants";
import { AnimatePresence, motion as m } from "framer-motion";
import { tmdb } from "./lib/tmdb";
import FlixoraSignature from "./components/FlixoraSignature";

const motion = m as any;

// Smart Search: Genre Detection Map
const GENRE_MAP: Record<string, string> = {
  action: "28",
  adventure: "12",
  animation: "16",
  anime: "16",
  cartoon: "16",
  comedy: "35",
  funny: "35",
  comedies: "35",
  crime: "80",
  documentary: "99",
  documentaries: "99",
  drama: "18",
  dramas: "18",
  family: "10751",
  kids: "10751",
  children: "10751",
  child: "10751",
  fantasy: "14",
  history: "36",
  horror: "27",
  scary: "27",
  ghost: "27",
  music: "10402",
  musical: "10402",
  mystery: "9648",
  romance: "10749",
  romantic: "10749",
  love: "10749",
  "sci-fi": "878",
  scifi: "878",
  space: "878",
  science: "878",
  thriller: "53",
  thrillers: "53",
  war: "10752",
  western: "37",
  westerns: "37",
};

const detectGenreId = (query: string): string | null => {
  const words = query.toLowerCase().split(/[\s,.-]+/);
  for (const word of words) {
    if (GENRE_MAP[word]) return GENRE_MAP[word];
  }
  return null;
};

const getInitialView = (pathname: string): ViewType => {
  if (pathname === "/settings") return "Settings";
  if (pathname === "/my-list") return "My List";
  if (pathname === "/profiles") return "Profiles";
  if (pathname === "/movies") return "Movies";
  if (pathname === "/tv-shows") return "TV Shows";
  if (pathname === "/anime") return "Anime";
  return "Home";
};

const AppContent: React.FC = () => {
  const { config, seasonalTheme } = useBrand();
  const { user, updateProgress } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [urlSearchParams, setUrlSearchParams] = useSearchParams();

  const [loading, setLoading] = useState(() => {
    try {
      return sessionStorage.getItem("flixora_splashed") !== "1";
    } catch {
      return false;
    }
  });

  const handleSplashComplete = useCallback(() => {
    try {
      sessionStorage.setItem("flixora_splashed", "1");
    } catch {}
    setLoading(false);
  }, []);
  const [currentView, setCurrentView] = useState<ViewType>(() =>
    getInitialView(location.pathname),
  );

  useEffect(() => {
    if (!user && ["Profiles", "Settings", "My List", "Dashboard"].includes(currentView)) {
      handleNavigate("Home");
    }
  }, [user]);

  // Update currentView on location change
  useEffect(() => {
    setCurrentView(getInitialView(location.pathname));
  }, [location.pathname]);
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const fallbackResolveRef = useRef<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackState, setPlaybackState] = useState({ season: 1, episode: 1 });
  const [movies, setMovies] = useState<Movie[]>(MOVIES);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerLabel, setDrawerLabel] = useState("");
  const [drawerParams, setDrawerParams] = useState<Record<string, string>>({});
  const [drawerEndpoint, setDrawerEndpoint] = useState<string | undefined>(
    undefined,
  );

  const [genreParams, setGenreParams] = useState<Record<string, string> | null>(
    null,
  );
  const [activeCategoryLabel, setActiveCategoryLabel] = useState<string | null>(
    null,
  );
  const [searchParams, setSearchParams] = useState<{
    query: string;
    genreId: number | "all";
  } | null>(null);

  // New state to hold the actual parameters used for the current view
  const [effectiveParams, setEffectiveParams] = useState<Record<
    string,
    string
  > | null>(null);

  useEffect(() => {
    const query = urlSearchParams.get("q");
    if (query) {
      setSearchParams({ query, genreId: "all" });
      setGenreParams(null);
      setActiveCategoryLabel(`Search: ${query}`);
    } else {
      setSearchParams(null);
      // Only clear if we were showing a search
      if (activeCategoryLabel?.startsWith("Search:")) {
        setActiveCategoryLabel(null);
      }
    }

    // Handle /live path (Legacy cleanup)
    if (window.location.pathname.startsWith("/live")) {
      navigate("/", { replace: true });
    }
  }, [urlSearchParams.get("q")]);

  // Consolidate data fetching to prevent race conditions
  useEffect(() => {
    // Start loading content immediately, don't wait for splash screen to finish
    let isMounted = true;

    const loadContent = async () => {
      try {
        let mainEndpoint = "/trending/all/day";
        let secondaryEndpoint = "/movie/popular";
        let params: Record<string, string> = {};

        if (searchParams) {
          if (searchParams.genreId !== "all") {
            // Explicit genre from UI
            mainEndpoint = "/discover/movie";
            params = {
              with_genres: searchParams.genreId.toString(),
              sort_by: "popularity.desc",
            };
          } else {
            // Standard Text Search
            mainEndpoint = "/search/multi";
            params = { query: searchParams.query, include_adult: "false" };
          }
          secondaryEndpoint = mainEndpoint;
        } else if (genreParams) {
          mainEndpoint = genreParams.endpoint || "/discover/movie";
          secondaryEndpoint =
            mainEndpoint === "/discover/tv"
              ? "/tv/top_rated"
              : "/movie/top_rated";
          const { endpoint: _endpoint, ...otherParams } = genreParams;
          params = { ...otherParams };
        } else if (currentView === "Movies") {
          mainEndpoint = "/discover/movie";
          secondaryEndpoint = "/movie/top_rated";
        } else if (currentView === "TV Shows") {
          mainEndpoint = "/discover/tv";
          secondaryEndpoint = "/tv/top_rated";
        } else if (currentView === "Anime") {
          mainEndpoint = "/discover/tv";
          secondaryEndpoint = "/discover/tv";
          params = {
            with_genres: "16",
            with_original_language: "ja",
            sort_by: "popularity.desc",
            'vote_count.gte': '150',
            'vote_average.gte': '6.5',
          };
        }

        // Update effective params immediately for UI consistency
        if (isMounted) setEffectiveParams(params);

        const [mainData, secondaryData] = await Promise.all([
          tmdb.fetch(mainEndpoint, params),
          searchParams
            ? Promise.resolve(null)
            : tmdb.fetch(secondaryEndpoint, params),
        ]);

        if (!isMounted) return;

        const normalize = (item: any): Movie => ({
          id: item.id,
          tmdb_id: item.id,
          title: item.title || item.name || "Untitled",
          poster: item.poster_path || "",
          backdrop: item.backdrop_path || "",
          rating: Number(item.vote_average?.toFixed(1)) || 0,
          votes: item.vote_count || 0,
          year:
            (item.release_date || item.first_air_date || "").split("-")[0] ||
            "N/A",
          release_date: item.release_date || item.first_air_date || "",
          genres: ["Action", "Drama"],
          description: item.overview || "No description available.",
          type:
            currentView === "Anime"
              ? "Anime"
              : item.media_type === "tv" || item.first_air_date
                ? "TV Show"
                : "Movie",
        });

        const combined = [
          ...(mainData?.results || []).filter((item: any) => item.media_type !== "person").map(normalize),
          ...(secondaryData?.results || []).filter((item: any) => item.media_type !== "person").map(normalize),
        ].filter((m) => (searchParams ? Boolean(m.poster) : Boolean(m.poster && m.backdrop)));

        const now = new Date();
        now.setHours(0, 0, 0, 0);

        const releasedOnly = combined.filter((m) => {
          if (!m.release_date) return true;
          const rDate = new Date(m.release_date);
          return rDate <= now;
        });

        const unique = Array.from(
          new Map(releasedOnly.map((m) => [m.id, m])).values(),
        );
        setMovies(unique);
      } catch (err) {
        if (isMounted) console.error("Failed to load content:", err);
      }
    };

    loadContent();

    return () => {
      isMounted = false;
    };
  }, [currentView, genreParams, searchParams]); // Removed 'loading' dependency to start fetch immediately

  useEffect(() => {
    const handleScroll = () => setShowScrollTop(window.scrollY > 600);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleRate = (id: number, rating: number) => {
    setMovies((prev) => {
      const updated = prev.map((m) =>
        m.id === id
          ? { ...m, rating: Math.min(10, (m.rating + rating) / 2) }
          : m,
      );
      return [...updated].sort((a, b) => b.rating - a.rating);
    });
  };

  const handleSelectMovie = (m: Movie | null) => {
    if (m) {
      const newParams = new URLSearchParams(urlSearchParams);
      newParams.set("v", m.id.toString());
      newParams.set("t", ["TV Show", "Series", "Anime"].includes(m.type) ? "tv" : "mv");
      setUrlSearchParams(newParams);
      setSelectedMovie(m);
    } else {
      const newParams = new URLSearchParams(urlSearchParams);
      newParams.delete("v");
      newParams.delete("t");
      newParams.delete("play");
      setUrlSearchParams(newParams);
      setSelectedMovie(null);
      setIsPlaying(false);
    }
  };

  const handlePlay = (movie: Movie, s: number = 1, e: number = 1) => {
    // Add to continue watching immediately if user is signed in
    if (user) {
      updateProgress(movie, s, e, 1);
    }
    
    const newParams = new URLSearchParams(urlSearchParams);
    newParams.set("v", movie.id.toString());
    newParams.set("t", ["TV Show", "Series", "Anime"].includes(movie.type) ? "tv" : "mv");
    newParams.set("play", "1");
    newParams.set("s", s.toString());
    newParams.set("e", e.toString());
    setUrlSearchParams(newParams);

    setSelectedMovie(movie);
    setPlaybackState({ season: s, episode: e });
    setIsPlaying(true);
  };

  useEffect(() => {
    // When URL params change, sync the modal state
    const vId = urlSearchParams.get("v");
    const play = urlSearchParams.get("play");
    const tParam = urlSearchParams.get("t");
    let createdPlaceholder = false;

    if (!vId) {
      setSelectedMovie(null);
      setIsPlaying(false);
    } else if (vId && !selectedMovie) {
      // Basic fallback shell if page reloaded with a direct URL. Playback stays
      // paused until this shell is replaced with real metadata by the resolver.
      createdPlaceholder = true;
      setSelectedMovie({
        id: Number(vId),
        tmdb_id: Number(vId),
        title: "Loading...",
        poster: "",
        backdrop: "",
        rating: 0,
        votes: 0,
        year: "",
        release_date: "",
        genres: [],
        description: "",
        type: tParam === "tv" ? "TV Show" : "Movie",
      });
    }

    const isPlaceholder = selectedMovie?.title === "Loading..." || createdPlaceholder;

    if (play === "1" && vId) {
      const sStr = urlSearchParams.get("s");
      const eStr = urlSearchParams.get("e");
      if (
        sStr &&
        eStr &&
        (!isPlaying ||
          playbackState.season !== Number(sStr) ||
          playbackState.episode !== Number(eStr))
      ) {
        setPlaybackState({ season: Number(sStr), episode: Number(eStr) });
      }
      if (!isPlaceholder) setIsPlaying(true);
    } else if (!play && isPlaying) {
      setIsPlaying(false);
    }
  }, [urlSearchParams]); // Sync when URL changes, like Back/Forward buttons

  // Resolve the temporary direct-link shell before opening the player, so the
  // loading screen can use the real title logo instead of "Loading..." text.
  useEffect(() => {
    const vId = urlSearchParams.get("v");
    if (!vId || !selectedMovie || selectedMovie.title !== "Loading...") return;

    const id = Number(vId);
    if (!Number.isFinite(id)) return;
    const wantedV = String(id);
    const isTv =
      urlSearchParams.get("t") === "tv" ||
      selectedMovie.type === "TV Show" ||
      selectedMovie.type === "Anime";

    const finish = (resolved: Movie) => {
      if (urlSearchParams.get("v") !== wantedV) return;
      fallbackResolveRef.current = null;
      setSelectedMovie(resolved);
      if (urlSearchParams.get("play") === "1") setIsPlaying(true);
    };

    const localMatch = movies.find((m) => m.id === id || m.tmdb_id === id);
    if (localMatch) {
      finish(localMatch);
      return;
    }

    if (fallbackResolveRef.current === id) return;
    fallbackResolveRef.current = id;
    let cancelled = false;

    tmdb
      .fetch(`/${isTv ? "tv" : "movie"}/${id}`)
      .then((item: any) => {
        if (cancelled || !item) return;
        finish({
          id: item.id,
          tmdb_id: item.id,
          title: item.title || item.name || "Untitled",
          poster: item.poster_path || "",
          backdrop: item.backdrop_path || "",
          rating: Number(item.vote_average?.toFixed(1)) || 0,
          votes: item.vote_count || 0,
          year:
            (item.release_date || item.first_air_date || "").split("-")[0] ||
            "N/A",
          release_date: item.release_date || item.first_air_date || "",
          genres: [],
          description: item.overview || "No description available.",
          type: isTv ? "TV Show" : "Movie",
        });
      })
      .catch(() => {
        fallbackResolveRef.current = null;
        // Keep direct links usable even if metadata lookup is unavailable.
        if (!cancelled && urlSearchParams.get("play") === "1") setIsPlaying(true);
      });

    return () => {
      cancelled = true;
    };
  }, [movies, selectedMovie, urlSearchParams]);

  const handleNavigate = (view: ViewType) => {
    setSelectedMovie(null);
    if (
      view !== "Home" ||
      (view === "Home" &&
        ((genreParams && !genreParams.fromBack) || searchParams))
    ) {
      setGenreParams(null);
      setActiveCategoryLabel(null);
      setSearchParams(null);
      setEffectiveParams(null);
      const newParams = new URLSearchParams(urlSearchParams);
      if (newParams.has("q")) {
        newParams.delete("q");
        setUrlSearchParams(newParams);
      }
    }
  };

  const handleSetFilter = (
    params: Record<string, string>,
    label: string,
    endpoint?: string,
  ) => {
    setGenreParams({ ...params, endpoint: endpoint || "/discover/movie" });
    setActiveCategoryLabel(label);
    if (location.pathname !== "/") {
      navigate("/");
    }
    setCurrentView("Home");
    setIsDrawerOpen(false); // Close drawer if it was open (though we might not need it anymore)
  };

  const handleClearSearch = () => {
    setGenreParams(null);
    setActiveCategoryLabel(null);
    setSearchParams(null);
    setEffectiveParams(null);
    const newParams = new URLSearchParams(urlSearchParams);
    newParams.delete("q");
    setUrlSearchParams(newParams);
    if (location.pathname !== "/") {
      navigate("/");
    }
    setCurrentView("Home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDrawerSelect = (
    params: Record<string, string>,
    label: string,
    endpoint?: string,
  ) => {
    setDrawerParams(params);
    setDrawerLabel(label);
    setDrawerEndpoint(endpoint);
    setIsDrawerOpen(true);
  };

  const showNavbar = !loading && !isPlaying;
  const nowDate = new Date();
  const isNewYear2027Active =
    seasonalTheme === "NewYear2027" ||
    (seasonalTheme === "Auto" &&
      ((nowDate.getMonth() === 11 && nowDate.getDate() >= 26) ||
        nowDate.getMonth() === 0));

  return (
    <div className="min-h-screen bg-transparent text-white selection:bg-[var(--primary)] selection:text-[#09090B] transition-all duration-1000 flex flex-col relative">
      <AmbientBackground
        currentView={currentView}
        isCategoryView={!!genreParams || !!searchParams}
      />
      <NewYearEffects hidden={isPlaying} />
      <AnimatePresence mode="wait">
        {loading ? (
          <SplashScreen key="splash-fixed" onComplete={handleSplashComplete} />
        ) : (
          <motion.div
            key="app-main"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="flex-1 flex flex-col"
          >
            {showNavbar && isNewYear2027Active && (
              <div className="absolute top-0 left-0 right-0 z-[2990] pointer-events-none">
                <Hanging2027Balloons visible={!isPlaying} />
              </div>
            )}
            {showNavbar && (
              <Navbar
                onNavigate={handleNavigate}
                currentView={currentView}
                movies={movies}
                onSelectMovie={handleSelectMovie}
                onPlay={handlePlay}
                isDetailsOpen={!!selectedMovie}
                onCloseDetails={() => handleSelectMovie(null)}
                activeCategoryLabel={activeCategoryLabel}
                onSearch={(q, g) => {
                  const newParams = new URLSearchParams(urlSearchParams);
                  if (q) newParams.set("q", q);
                  else newParams.delete("q");
                  setUrlSearchParams(newParams);
                  setSearchParams({ query: q, genreId: g });
                  setGenreParams(null);
                  setActiveCategoryLabel(q ? `Search: ${q}` : null);
                  if (location.pathname !== "/") navigate("/");
                  setCurrentView("Home");
                }}
              />
            )}
            <main className="relative flex-1">
              <Suspense fallback={null}>
              <AnimatePresence mode="wait">
                {(currentView === "Home" ||
                  currentView === "Movies" ||
                  currentView === "TV Shows" ||
                  currentView === "Anime") && (
                  <motion.div
                    key={currentView + (activeCategoryLabel || "")}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <Home
                      movies={movies}
                      viewType={currentView}
                      onPlay={(m, s, e) => handlePlay(m, s, e)}
                      onSelect={handleSelectMovie}
                      onRate={handleRate}
                      isCategoryView={!!genreParams || !!searchParams}
                      onSeeAll={handleSetFilter}
                      currentParams={effectiveParams || genreParams}
                      activeCategoryLabel={activeCategoryLabel}
                      onClearSearch={handleClearSearch}
                    />
                  </motion.div>
                )}
                {currentView === "Dashboard" && (
                  <motion.div
                    key="dashboard"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <UserDashboardView />
                  </motion.div>
                )}
                {currentView === "Settings" && (
                  <motion.div
                    key="settings"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <SettingsView />
                  </motion.div>
                )}
                {currentView === "My List" && (
                  <motion.div
                    key="my-list"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <MyListView onBack={() => handleNavigate("Home")} />
                  </motion.div>
                )}
                {currentView === "Profiles" && (
                  <motion.div
                    key="profiles"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <ProfilesView onBack={() => handleNavigate("Home")} />
                  </motion.div>
                )}
              </AnimatePresence>
              </Suspense>
            </main>

            {currentView !== "Settings" && (
              <footer className="bg-black/20 backdrop-blur-md border-t border-white/5 pb-32 md:pb-12 pt-10 mt-20">
                <FlixoraSignature />
              </footer>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <Suspense fallback={null}>
        <AnimatePresence>
          {selectedMovie && !isPlaying && (
            <DetailsView
              key={selectedMovie.id}
              movie={selectedMovie}
              movies={movies}
              onClose={() => handleSelectMovie(null)}
              onPlay={(s, e) => handlePlay(selectedMovie, s, e)}
              onSelectMovie={handleSelectMovie}
            />
          )}
        </AnimatePresence>
        {isPlaying && selectedMovie && (
          <VidlinkPlayer
            movie={selectedMovie}
            initialSeason={playbackState.season}
            initialEpisode={playbackState.episode}
            onClose={() => {
              const newParams = new URLSearchParams(urlSearchParams);
              newParams.delete("play");
              setUrlSearchParams(newParams);
              setIsPlaying(false);
            }}
          />
        )}
      </Suspense>

      <CategoryDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        label={drawerLabel}
        params={drawerParams}
        endpoint={drawerEndpoint}
        onSelectMovie={handleSelectMovie}
      />

      <AuthModal />
      <ProfileSetupModal />
      <ProfileModal />
      <ActionFeedback />
      <NewYearPopup ready={!loading && !isPlaying} />
    </div>
  );
};

const App: React.FC = () => (
  <AuthProvider>
    <BrandProvider>
      <AppContent />
    </BrandProvider>
  </AuthProvider>
);
export default App;
