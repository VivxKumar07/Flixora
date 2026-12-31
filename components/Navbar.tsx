import { motion as m, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import {
  Search,
  User,
  Home as HomeIcon,
  Film,
  ImageOff,
  Star,
  X,
  Compass,
  Layers,
  Mic,
  Settings,
  Bookmark,
  Clapperboard,
  Tv,
  Sparkles,
} from "lucide-react";
import { ViewType, Movie } from "../types";
import { useBrand } from "./BrandContext";
import React, { useState, useEffect, useRef } from "react";
import { tmdb } from "../lib/tmdb";
import ProfileSidebar from "./ProfileSidebar";
import SearchOverlay from "./SearchOverlay";
import { useAuth } from "./AuthContext";

import { useDevice } from "../hooks/useDevice";

const motion = m as any;

interface NavbarProps {
  onNavigate: (view: ViewType) => void;
  currentView: ViewType;
  movies: Movie[];
  onSelectMovie: (movie: Movie) => void;
  onPlay: (movie: Movie, s?: number, e?: number) => void;
  activeCategoryLabel?: string | null;
  onSearch: (query: string, genreId: number | "all") => void;
  isDetailsOpen?: boolean;
  onCloseDetails?: () => void;
}

const AnimeIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M4 6h16" />
    <path d="M6 10h12" />
    <path d="M8 6v14" />
    <path d="M16 6v14" />
    <path d="M12 2l1 2.2L15.2 5 13 5.8 12 8l-1-2.2L8.8 5 11 4.2 12 2z" fill="currentColor" stroke="none" />
  </svg>
);

const BrandLogo: React.FC<{
  config: any;
  isBackView?: boolean;
  onBack?: () => void;
}> = ({ config, isBackView, onBack }) => {
  const Component: React.ElementType = isBackView ? "div" : Link;
  const props = isBackView ? { onClick: onBack } : { to: "/" };

  return (
    <Component
      className="flex items-center gap-3.5 cursor-pointer group shrink-0 no-underline"
      {...(props as any)}
    >
      {isBackView && (
        <div className="w-10 h-10 flex items-center justify-center rounded-full liquid-glass-pill hover:scale-105 transition-transform flex-shrink-0">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-white"
          >
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </div>
      )}
      <div className="h-14 px-4 md:px-5 rounded-full liquid-glass-pill flex items-center transition-transform duration-300 group-hover:scale-[1.04] flex-shrink-0">
        <img
          src="https://i.ibb.co/8DFCYwTJ/Flixora.png"
          alt="Flixora"
          className="h-7 md:h-8 object-contain drop-shadow-[0_4px_20px_rgba(0,0,0,0.8)]"
        />
      </div>
    </Component>
  );
};

const NavItem = React.forwardRef<
  HTMLAnchorElement,
  {
    active: boolean;
    to: string;
    label: string;
    onClick?: () => void;
    icon?: React.ReactNode;
    compact?: boolean;
    dot?: boolean;
  }
>(({ active, to, label, onClick, icon, compact, dot }, ref) => {
  return (
    <Link
      ref={ref}
      to={to}
      onClick={onClick}
      className={`relative z-10 flex items-center justify-center rounded-full font-semibold tracking-wide transition-colors duration-200 whitespace-nowrap ${
        compact ? "gap-1.5 h-11 px-3 lg:px-3.5 2xl:px-5 text-[14px] 2xl:text-[15px]" : "gap-2 h-11 px-5 text-[15px]"
      } ${
        active ? "text-white" : "text-white/65 hover:text-white"
      }`}
    >
      {active && (
        <m.div
          layoutId="liquid-nav-pill"
          className="absolute inset-0 rounded-full z-[-1] border border-white/40"
          style={{
            background:
              "linear-gradient(180deg, color-mix(in srgb, var(--fluid-theme, #8B5CF6) 46%, rgba(255,255,255,0.28)) 0%, color-mix(in srgb, var(--fluid-theme, #8B5CF6) 24%, rgba(255,255,255,0.10)) 100%)",
            boxShadow:
              "inset 0 1px 0 rgba(255,255,255,0.55), 0 0 18px color-mix(in srgb, var(--fluid-theme, #8B5CF6) 35%, transparent), 0 10px 24px rgba(0,0,0,0.4)",
          }}
          transition={{ type: "spring", stiffness: 380, damping: 28 }}
        />
      )}
      {icon && (
        <span className="flex-shrink-0">
          {React.cloneElement(icon as React.isValidElement, { size: compact ? 18 : 20 })}
        </span>
      )}
      <span>{label}</span>
      {dot && <span className="nav-notification-dot" aria-label="New episodes" />}
    </Link>
  );
});

NavItem.displayName = "NavItem";

const MobileBottomNavItem: React.FC<{
  active: boolean;
  to?: string;
  onClick?: () => void;
  icon: React.ReactNode;
  dot?: boolean;
}> = ({ active, to, onClick, icon, dot }) => {
  const Component = to ? Link : "button";
  return (
    <Component
      {...(to ? { to } : { onClick })}
      className={`relative flex items-center justify-center w-12 h-12 rounded-2xl transition-all duration-300 ${active ? "opacity-100" : "hover:bg-white/5"}`}
      style={active ? { backgroundColor: 'var(--fluid-theme-nav-bottom-bg, rgba(255,255,255,0.15))' } : {}}
    >
      <div
        className={`transition-all duration-500 ${active ? "scale-110 text-white" : "opacity-40 text-white hover:opacity-100"}`}
      >
        {React.cloneElement(icon as React.isValidElement, { size: 22 })}
      </div>
      {dot && <span className="nav-notification-dot absolute top-1 right-1" aria-label="New episodes" />}
    </Component>
  );
};

export default function Navbar({
  onNavigate,
  currentView,
  movies,
  onSelectMovie,
  onPlay,
  activeCategoryLabel,
  onSearch,
  isDetailsOpen,
  onCloseDetails,
}: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = useRef(0);
  const [showProfileSidebar, setShowProfileSidebar] = useState(false);
  const [isSearchOverlayOpen, setIsSearchOverlayOpen] = useState(false);
  const [startWithVoice, setStartWithVoice] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  const { config, brand, newEpisodeNotifications, seasonalTheme } = useBrand();
  const nowDate = new Date();
  const isNewYearActive =
    seasonalTheme === "NewYear2027" ||
    (seasonalTheme === "Auto" &&
      ((nowDate.getMonth() === 11 && nowDate.getDate() >= 26) ||
        nowDate.getMonth() === 0));
  const { device, isMobile, isTV } = useDevice();
  const { user, setAuthModalOpen, setProfileModalOpen, logout } = useAuth();

  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const openSearch = (voice: boolean = false) => {
    setStartWithVoice(voice);
    setIsSearchOverlayOpen(true);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        e.preventDefault();
        openSearch(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;

      // Background solid state
      setScrolled(currentScrollY > 20);

      // Visibility state (hide on scroll down, show on scroll up)
      const isAtBottom =
        window.innerHeight + currentScrollY >=
        document.documentElement.scrollHeight - 50;

      if (isAtBottom) {
        setIsVisible(false);
      } else if (currentScrollY > lastScrollY.current && currentScrollY > 100) {
        setIsVisible(false);
      } else {
        setIsVisible(true);
      }

      lastScrollY.current = currentScrollY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });

    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
        setIsSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (searchQuery.trim().length > 0) {
        setIsSearching(true);
        try {
          const data = await tmdb.fetch("/search/multi", {
            query: searchQuery,
            include_adult: "false",
          });
          if (data && data.results) {
            const processed = data.results
              .map((item: any) => ({
                id: item.id,
                tmdb_id: item.id,
                title: item.title || item.name || "Untitled",
                poster: item.poster_path
                  ? tmdb.getImage(item.poster_path, "w185")
                  : null,
                backdrop: item.backdrop_path
                  ? tmdb.getImage(item.backdrop_path, "w780")
                  : null,
                year:
                  (item.release_date || item.first_air_date || "").split(
                    "-",
                  )[0] || "N/A",
                rating: Number(item.vote_average?.toFixed(1)) || 0,
                type:
                  item.media_type === "tv" || item.first_air_date
                    ? "TV Show"
                    : "Movie",
                description: item.overview || "",
              }))
              .filter(
                (item: any) => item.media_type !== "person" && item.poster,
              );
            setSearchResults(processed);
            setShowSuggestions(true);
          }
        } catch (err) {
          console.error(err);
        } finally {
          setIsSearching(false);
        }
      } else {
        setSearchResults([]);
        setShowSuggestions(false);
      }
    }, 100);
    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      onSearch(searchQuery.trim(), "all");
      setShowSuggestions(false);
      setSearchQuery("");
      setIsSearchFocused(false);
      if (inputRef.current) inputRef.current.blur();
    }
  };

  const isSolid = brand !== "Default";

  return (
    <>
      <nav
        id="main-navbar"
        style={{
          paddingTop:
            isNewYearActive && !scrolled
              ? isMobile
                ? "calc(env(safe-area-inset-top, 0px) + 52px)"
                : "calc(env(safe-area-inset-top, 0px) + 64px)"
              : "calc(env(safe-area-inset-top, 0px) + 14px)",
          height: isTV ? "100px" : "auto",
          transition: "padding-top 0.35s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        className="fixed top-0 left-0 right-0 z-[3000] pointer-events-none"
      >
        <div
          className={`relative max-w-[1800px] mx-auto px-4 md:px-6 lg:px-10 h-16 grid grid-cols-[1fr_auto_1fr] items-center gap-3 transition-all duration-500 ${
            isSolid ? "scale-[0.98]" : "scale-100"
          } ${isTV ? "scale-105" : ""}`}
        >
          <div className="justify-self-start shrink-0 pointer-events-auto">
            <BrandLogo
              config={config}
              isBackView={
                isDetailsOpen ||
                currentView === "Settings" ||
                currentView === "Profiles" ||
                currentView === "My List" ||
                !!activeCategoryLabel
              }
              onBack={isDetailsOpen ? onCloseDetails : () => onNavigate("Home")}
            />
          </div>

          <div className="justify-self-center min-w-0 pointer-events-auto">
          <motion.div
            initial={{ y: -12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="hidden md:flex items-center gap-0.5 lg:gap-1 h-14 liquid-glass-pill rounded-full px-1.5"
          >
            <NavItem
              compact
              key="nav-home"
              active={currentView === "Home" && !activeCategoryLabel}
              to="/"
              onClick={() => onNavigate("Home")}
              label="Home"
              icon={<HomeIcon />}
            />
            <NavItem
              compact
              key="nav-movies"
              active={currentView === "Movies"}
              to="/movies"
              onClick={() => onNavigate("Movies")}
              label="Movies"
              icon={<Clapperboard />}
            />
            <NavItem
              compact
              key="nav-shows"
              active={currentView === "TV Shows"}
              to="/tv-shows"
              onClick={() => onNavigate("TV Shows")}
              label="Shows"
              icon={<Tv />}
            />
            <NavItem
              compact
              key="nav-anime"
              active={currentView === "Anime"}
              to="/anime"
              onClick={() => onNavigate("Anime")}
              label="Anime"
              icon={<AnimeIcon />}
              dot={newEpisodeNotifications}
            />
            <div className="hidden lg:block">
              <NavItem
                compact
                key="nav-mylist"
                active={currentView === "My List"}
                to="/my-list"
                onClick={() => onNavigate("My List")}
                label="My List"
                icon={<Bookmark />}
              />
            </div>
          </motion.div>
          </div>

          <div className="justify-self-end hidden md:flex items-center gap-1.5 shrink-0 pointer-events-auto h-14 liquid-glass-pill rounded-full px-1.5">
            <button
              onClick={() => openSearch(false)}
              className="h-11 px-3.5 xl:px-4 flex items-center gap-2 rounded-full bg-white/[0.06] hover:bg-white/[0.14] text-white/85 hover:text-white transition-all text-[14px] 2xl:text-[15px] font-medium"
              aria-label="Search"
              title="Search (Ctrl+K)"
            >
              <Search size={18} />
              <span className="hidden xl:inline text-white/65">Search…</span>
              <kbd className="hidden 2xl:inline-block text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-white/10 text-white/75">
                ⌘K
              </kbd>
            </button>

            <Link
              to="/settings"
              onClick={() => onNavigate("Settings")}
              className={`w-11 h-11 flex items-center justify-center rounded-full transition-all ${
                currentView === "Settings"
                  ? "theme-btn-primary shadow-lg"
                  : "text-white/75 hover:text-white hover:bg-white/10"
              }`}
              aria-label="Settings"
              title="Settings"
            >
              <Settings size={19} />
            </Link>

            {user ? (
              <button
                onClick={() => setProfileModalOpen(true)}
                className="w-11 h-11 rounded-full overflow-hidden border border-white/25 hover:border-white/60 transition-all flex items-center justify-center bg-white/10"
                title="Profile"
              >
                {user.photoURL ? (
                  <img src={user.photoURL} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <User size={19} className="text-white/85" />
                )}
              </button>
            ) : (
              <button
                onClick={() => setAuthModalOpen(true)}
                className="h-11 px-3.5 lg:px-4 flex items-center gap-2 rounded-full bg-white/15 hover:bg-white text-white hover:text-[#09090B] text-[15px] font-semibold transition-all"
                title="Sign In"
                aria-label="Sign In"
              >
                <User size={17} />
                <span className="hidden lg:inline">Sign In</span>
              </button>
            )}
          </div>
        </div>
      </nav>

      <div className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-[5000] px-2 w-full flex justify-center">
        <div
          className="bg-[#0A0A0A]/95 border border-white/10 rounded-full flex items-center justify-between gap-0.5 px-2 py-1.5 max-w-[calc(100vw-16px)] overflow-x-auto no-scrollbar shadow-[0_12px_30px_rgba(0,0,0,0.65)]"
          style={{
            paddingBottom: "calc(env(safe-area-inset-bottom, 0px) / 2 + 8px)",
          }}
        >
          <MobileBottomNavItem
            active={currentView === "Home" && !activeCategoryLabel}
            to="/"
            onClick={() => onNavigate("Home")}
            icon={<HomeIcon />}
          />
          <MobileBottomNavItem
            active={currentView === "Movies"}
            to="/movies"
            onClick={() => onNavigate("Movies")}
            icon={<Clapperboard />}
          />
          <MobileBottomNavItem
            active={currentView === "TV Shows"}
            to="/tv-shows"
            onClick={() => onNavigate("TV Shows")}
            icon={<Tv />}
          />
          <MobileBottomNavItem
            active={currentView === "Anime"}
            to="/anime"
            onClick={() => onNavigate("Anime")}
            icon={<AnimeIcon />}
            dot={newEpisodeNotifications}
          />
          <MobileBottomNavItem
            active={currentView === "My List"}
            to="/my-list"
            onClick={() => onNavigate("My List")}
            icon={<Bookmark />}
          />
          <MobileBottomNavItem
            active={isSearchOverlayOpen}
            onClick={() => openSearch(false)}
            icon={<Search />}
          />
          <MobileBottomNavItem
            active={currentView === "Settings"}
            to="/settings"
            onClick={() => onNavigate("Settings")}
            icon={<Settings />}
          />
          <MobileBottomNavItem
            active={false}
            to={user ? "/profiles" : undefined}
            onClick={
              user ? () => onNavigate("Profiles") : () => setAuthModalOpen(true)
            }
            icon={
              user && user.photoURL ? (
                <img
                  src={user.photoURL}
                  className="w-6 h-6 rounded-full object-cover"
                  alt="Profile"
                />
              ) : (
                <User />
              )
            }
          />
        </div>
      </div>

      <ProfileSidebar
        isOpen={showProfileSidebar}
        onClose={() => setShowProfileSidebar(false)}
        onSelectMovie={onSelectMovie}
      />
      <SearchOverlay
        isOpen={isSearchOverlayOpen}
        onClose={() => setIsSearchOverlayOpen(false)}
        onSelectMovie={onSelectMovie}
        onPlay={onPlay}
        startWithVoice={startWithVoice}
        onSearch={onSearch}
      />
    </>
  );
}