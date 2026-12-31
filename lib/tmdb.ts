
const PROXY_BASE = "https://flixora.vivxkumar07.workers.dev";
const IMAGE_BASE = "https://image.tmdb.org/t/p";

// Simple in-memory cache for the current session
const fetchCache: Record<string, any> = {};

// Offline fallback items when TMDB proxy is unreachable
const MOCK_ITEMS = [
  {
    id: 157336,
    tmdb_id: 157336,
    title: "Interstellar",
    name: "Interstellar",
    poster_path: "/gEU2La636Z8g6gcyg6gZ3vG6Z8g.jpg",
    backdrop_path: "/xJHb7v0vTDzR80KbtAx9jSgDiyB.jpg",
    vote_average: 8.4,
    vote_count: 32540,
    release_date: "2014-11-05",
    first_air_date: "2014-11-05",
    overview: "The adventures of a group of explorers who make use of a newly discovered wormhole to surpass the limitations on human space travel and conquer the vast distances involved in an interstellar voyage.",
    media_type: "movie",
    genre_ids: [12, 18, 878],
    popularity: 98.4
  },
  {
    id: 872585,
    tmdb_id: 872585,
    title: "Oppenheimer",
    name: "Oppenheimer",
    poster_path: "/8Gxv0Z7gZgfeGg76S96g1j7v66E.jpg",
    backdrop_path: "/fm6nm0Ofrv70A0EQZ6GZ0g8aa3C.jpg",
    vote_average: 8.1,
    vote_count: 11450,
    release_date: "2023-07-19",
    first_air_date: "2023-07-19",
    overview: "The story of J. Robert Oppenheimer's role in the development of the atomic bomb during World War II.",
    media_type: "movie",
    genre_ids: [36, 18, 53],
    popularity: 95.2
  },
  {
    id: 155,
    tmdb_id: 155,
    title: "The Dark Knight",
    name: "The Dark Knight",
    poster_path: "/qJ2tW6WMUDg9s7v25kg99Z7oyY3.jpg",
    backdrop_path: "/dqK964gYmSu0gLbuVg9YgU8g6ft.jpg",
    vote_average: 8.5,
    vote_count: 31500,
    release_date: "2008-07-16",
    first_air_date: "2008-07-16",
    overview: "Batman raises the stakes in his war on crime. With the help of Lt. Jim Gordon and District Attorney Harvey Dent, Batman sets out to dismantle the remaining criminal organizations that plague the streets.",
    media_type: "movie",
    genre_ids: [28, 80, 18, 53],
    popularity: 97.8
  },
  {
    id: 533535,
    tmdb_id: 533535,
    title: "Deadpool & Wolverine",
    name: "Deadpool & Wolverine",
    poster_path: "/8cdWv60Z67225g6g0y9p0SgD0hG.jpg",
    backdrop_path: "/yD1dr7M0W7W3w6Gg3v0p0SgD0hG.jpg",
    vote_average: 7.8,
    vote_count: 4500,
    release_date: "2024-07-24",
    first_air_date: "2024-07-24",
    overview: "A listless Wade Wilson toils in civilian life. His days as the moral flexible mercenary, Deadpool, behind him. When his homeworld faces an existential threat, Wade must reluctantly suit-up again with an even more reluctant Wolverine.",
    media_type: "movie",
    genre_ids: [28, 35, 878],
    popularity: 99.2
  },
  {
    id: 120,
    tmdb_id: 120,
    title: "The Lord of the Rings: The Fellowship of the Ring",
    name: "The Lord of the Rings: The Fellowship of the Ring",
    poster_path: "/6oom6Qjk80iMvNvn87v6j8oiMvN.jpg",
    backdrop_path: "/v85Nf4U0XqS8lXWe5eJvW3n03iB.jpg",
    vote_average: 8.4,
    vote_count: 24300,
    release_date: "2001-12-18",
    first_air_date: "2001-12-18",
    overview: "Young hobbit Frodo Baggins, after inheriting a mysterious ring, must leave his home and embark on a perilous journey across Middle-earth to destroy it, assisted by a fellowship of heroes.",
    media_type: "movie",
    genre_ids: [12, 14, 28],
    popularity: 91.5
  },
  {
    id: 119051,
    tmdb_id: 119051,
    title: "Wednesday",
    name: "Wednesday",
    poster_path: "/91Y76X077Z783gC86g66Gg7gC68.jpg",
    backdrop_path: "/iH937vIrX3893638g637S77S738.jpg",
    vote_average: 8.5,
    vote_count: 8120,
    release_date: "2022-11-23",
    first_air_date: "2022-11-23",
    overview: "Wednesday Addams is sent to Nevermore Academy, a bizarre boarding school, where she attempts to master her emerging psychic ability, thwart a monstrous killing spree, and solve a 25-year-old mystery.",
    media_type: "tv",
    genre_ids: [35, 9648, 14],
    popularity: 96.7
  },
  {
    id: 66732,
    tmdb_id: 66732,
    title: "Stranger Things",
    name: "Stranger Things",
    poster_path: "/49WVk44G63LOmYOC6Y77936z67Y.jpg",
    backdrop_path: "/56v2byk6Fd7z9S7nWNTTy42Zf9Y.jpg",
    vote_average: 8.6,
    vote_count: 17200,
    release_date: "2016-07-15",
    first_air_date: "2016-07-15",
    overview: "When a young boy vanishes, a small town uncovers a mystery involving secret experiments, terrifying supernatural forces, and one strange little girl.",
    media_type: "tv",
    genre_ids: [18, 9648, 878],
    popularity: 94.8
  },
  {
    id: 1396,
    tmdb_id: 1396,
    title: "Breaking Bad",
    name: "Breaking Bad",
    poster_path: "/ztkFORv6gG69g6gY6ytg6Gg6Ytk.jpg",
    backdrop_path: "/ts7vO6Y6Ytg6GgY6ytS7v0oXe9.jpg",
    vote_average: 8.9,
    vote_count: 14200,
    release_date: "2008-01-20",
    first_air_date: "2008-01-20",
    overview: "A high school chemistry teacher diagnosed with inoperable lung cancer turns to manufacturing and selling methamphetamine with a former student in order to secure his family's future.",
    media_type: "tv",
    genre_ids: [18, 80],
    popularity: 98.1
  },
  {
    id: 100088,
    tmdb_id: 100088,
    title: "The Last of Us",
    name: "The Last of Us",
    poster_path: "/uKvPH6U5S9X6g6S9X6g6S9X6g6S.jpg",
    backdrop_path: "/2ybeY17vI3893638g637S77S738.jpg",
    vote_average: 8.6,
    vote_count: 5100,
    release_date: "2023-01-15",
    first_air_date: "2023-01-15",
    overview: "Twenty years after modern civilization has been destroyed, Joel, a hardened survivor, is hired to smuggle Ellie, a 14-year-old girl, out of an oppressive quarantine zone.",
    media_type: "tv",
    genre_ids: [18, 12, 10759],
    popularity: 93.3
  },
  {
    id: 71446,
    tmdb_id: 71446,
    title: "Money Heist",
    name: "Money Heist",
    poster_path: "/re9m6gH1S9X6g6S9X6g6S9X6g6S.jpg",
    backdrop_path: "/r7m9X6g6S9X6g6S9X6g6S9X6g6S.jpg",
    vote_average: 8.3,
    vote_count: 18400,
    release_date: "2017-05-02",
    first_air_date: "2017-05-02",
    overview: "To carry out the biggest heist in history, a mysterious man called The Professor recruits a band of eight robbers who have a single characteristic: none of them has anything to lose.",
    media_type: "tv",
    genre_ids: [18, 80],
    popularity: 92.1
  },
  {
    id: 299536,
    tmdb_id: 299536,
    title: "Avengers: Infinity War",
    name: "Avengers: Infinity War",
    poster_path: "/7WsyCh634ZPvthkWg9n91mS8A5s.jpg",
    backdrop_path: "/bOGv634ZPvthkWg9n91mS8A5s.jpg",
    vote_average: 8.3,
    vote_count: 28500,
    release_date: "2018-04-25",
    first_air_date: "2018-04-25",
    overview: "As the Avengers and their allies have continued to protect the world from threats too large for any one hero to handle, a new danger has emerged from the cosmic shadows: Thanos.",
    media_type: "movie",
    genre_ids: [28, 12, 878],
    popularity: 96.4
  },
  {
    id: 27205,
    tmdb_id: 27205,
    title: "Inception",
    name: "Inception",
    poster_path: "/9gk7AtlpSjHQfb4Xce4YEs760ee.jpg",
    backdrop_path: "/s3TBr7M0W7W3w6Gg3v0p0SgD0hG.jpg",
    vote_average: 8.4,
    vote_count: 35120,
    release_date: "2010-07-15",
    first_air_date: "2010-07-15",
    overview: "Cobb, a skilled thief who is the absolute best in the dangerous art of extraction, steals valuable secrets from deep within the subconscious during the dream state, when the mind is at its most vulnerable.",
    media_type: "movie",
    genre_ids: [28, 878, 12],
    popularity: 95.8
  },
  {
    id: 948508,
    tmdb_id: 948508,
    title: "Dune: Part Two",
    name: "Dune: Part Two",
    poster_path: "/czEmb9PgZD87g7uZsQA07398R6S.jpg",
    backdrop_path: "/xOM6Z6666s82Vvn87v6j8oiMvN.jpg",
    vote_average: 8.3,
    vote_count: 4800,
    release_date: "2024-03-01",
    first_air_date: "2024-03-01",
    overview: "Follow the mythic journey of Paul Atreides as he unites with Chani and the Fremen while on a path of revenge against the conspirators who destroyed his family.",
    media_type: "movie",
    genre_ids: [878, 12],
    popularity: 97.4
  }
];

// Deterministic shuffle based on seed
const seededShuffle = (array: any[], seed: string) => {
  let currentIndex = array.length;
  let temporaryValue;
  let randomIndex;
  
  // Create a simple number seed from string
  let seedValue = 0;
  for (let i = 0; i < seed.length; i++) {
    seedValue += seed.charCodeAt(i);
  }

  const random = () => {
    const x = Math.sin(seedValue++) * 10000;
    return x - Math.floor(x);
  };

  while (0 !== currentIndex) {
    randomIndex = Math.floor(random() * currentIndex);
    currentIndex -= 1;
    temporaryValue = array[currentIndex];
    array[currentIndex] = array[randomIndex];
    array[randomIndex] = temporaryValue;
  }
  return array;
};

// Return high-quality offline fallbacks structurally matching the requested endpoint
const getMockFallback = (endpoint: string, params: Record<string, string>) => {
  console.warn(`TMDB client offline backup triggered for endpoint: ${endpoint}`);

  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  if (cleanEndpoint.includes('/genre/movie/list') || cleanEndpoint.includes('/genre/tv/list')) {
    return {
      genres: [
        { id: 28, name: "Action" },
        { id: 12, name: "Adventure" },
        { id: 16, name: "Animation" },
        { id: 35, name: "Comedy" },
        { id: 80, name: "Crime" },
        { id: 99, name: "Documentary" },
        { id: 18, name: "Drama" },
        { id: 14, name: "Fantasy" },
        { id: 36, name: "History" },
        { id: 27, name: "Horror" },
        { id: 10402, name: "Music" },
        { id: 9648, name: "Mystery" },
        { id: 10749, name: "Romance" },
        { id: 878, name: "Sci-Fi" },
        { id: 53, name: "Thriller" },
        { id: 10752, name: "War" }
      ]
    };
  }

  // Details for specific movie
  if (cleanEndpoint.startsWith('/movie/') || cleanEndpoint.startsWith('/tv/')) {
    const parts = cleanEndpoint.split('/');
    const id = parseInt(parts[2]);
    const isVideos = parts[3] === 'videos';
    const isImages = parts[3] === 'images';
    const isRecommendations = parts[3] === 'recommendations';

    const item = MOCK_ITEMS.find(m => m.id === id) || MOCK_ITEMS[0];

    if (isVideos) {
      return {
        results: [
          { key: "qEVUtrk8_B4", site: "YouTube", type: "Trailer" },
          { key: "ShQXREjDLNo", site: "YouTube", type: "Teaser" }
        ]
      };
    }

    if (isImages) {
      return {
        backdrops: [
          { file_path: item.backdrop_path },
          { file_path: MOCK_ITEMS[(MOCK_ITEMS.indexOf(item) + 1) % MOCK_ITEMS.length].backdrop_path }
        ],
        logos: [
          { file_path: item.poster_path }
        ]
      };
    }

    if (isRecommendations) {
      const type = cleanEndpoint.startsWith('/movie/') ? 'movie' : 'tv';
      const filtered = MOCK_ITEMS.filter(m => m.media_type === type && m.id !== id);
      return {
        results: filtered.length > 0 ? filtered : MOCK_ITEMS.filter(m => m.id !== id)
      };
    }

    return item;
  }

  // Searches (Multi, Movie, TV)
  if (cleanEndpoint.includes('/search/')) {
    const query = (params.query || "").toLowerCase().trim();
    if (!query) {
      return { results: MOCK_ITEMS };
    }
    const filtered = MOCK_ITEMS.filter(m => 
      m.title.toLowerCase().includes(query) || 
      m.overview.toLowerCase().includes(query)
    );
    return {
      results: filtered.length > 0 ? filtered : MOCK_ITEMS.slice(0, 4)
    };
  }

  const isTvEndpoint = cleanEndpoint.includes('/tv/') || cleanEndpoint.includes('discover/tv');
  const isMovieEndpoint = cleanEndpoint.includes('/movie/') || cleanEndpoint.includes('discover/movie');

  // Filter items based on TV vs Movies
  let filteredList = MOCK_ITEMS;
  if (isTvEndpoint) {
    filteredList = MOCK_ITEMS.filter(m => m.media_type === 'tv');
  } else if (isMovieEndpoint) {
    filteredList = MOCK_ITEMS.filter(m => m.media_type === 'movie');
  }

  // Genre filtering
  const genreId = params.with_genres;
  if (genreId) {
    const gId = parseInt(genreId);
    if (!isNaN(gId)) {
      const matched = filteredList.filter(m => m.genre_ids.includes(gId));
      if (matched.length > 0) {
        filteredList = matched;
      }
    }
  }

  return {
    results: filteredList
  };
};

export const tmdb = {
  getImage: (path: string, size: string = 'w500') => {
    if (!path || !path.startsWith('/')) return path || "https://via.placeholder.com/800x1200?text=No+Image";
    return `${IMAGE_BASE}/${size}${path}`;
  },

  fetch: async (endpoint: string, params: Record<string, string> = {}) => {
    // Generate a daily seed to ensure data refreshes every 24 hours
    const dailySeed = new Date().toISOString().split('T')[0];
    
    const searchParams = new URLSearchParams({
      _refresh: dailySeed, // Custom parameter to bypass proxy/browser caching daily
      ...params
    });
    
    // Auto-randomize page if not specified to keep content fresh daily
    if (!searchParams.has('page') && endpoint.includes('discover')) {
      const day = new Date().getDate();
      const page = (day % 10) + 1; // Rotate through first 10 pages daily
      searchParams.set('page', page.toString());
    }

    const query = searchParams.toString();
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    
    const baseUrl = PROXY_BASE.replace(/\/+$/, "");
    const url = `${baseUrl}${cleanEndpoint}${query ? `?${query}` : ''}`;

    // Check cache first
    const cacheKey = url;
    if (fetchCache[cacheKey]) {
      return fetchCache[cacheKey];
    }

    // Check session storage for persistence across reloads
    try {
      const stored = sessionStorage.getItem(`tmdb_cache_${cacheKey}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        fetchCache[cacheKey] = parsed;
        return parsed;
      }
    } catch (e) {}
    
    let data = null;
    let success = false;

    // Fetch via configured TMDB proxy (with one quick retry for transient blips)
    let fromFallback = false;
    for (let attempt = 0; attempt < 2 && !success; attempt++) {
      try {
        const response = await fetch(url, {
          method: 'GET',
          headers: {
            'Accept': 'application/json'
          },
          referrerPolicy: 'strict-origin-when-cross-origin'
        });

        if (response.ok) {
          data = await response.json();
          success = true;
        } else {
          console.warn(`TMDB Proxy Error: ${response.status} ${response.statusText}`, url);
          if (response.status < 500 && response.status !== 429) break;
        }
      } catch (error) {
        console.warn(`TMDB Proxy network error (attempt ${attempt + 1}).`, error);
      }

      if (!success && attempt === 0) {
        await new Promise((r) => setTimeout(r, 350));
      }
    }

    // Offline fallback (never cache mock fallback so the next load retries live data)
    if (!success || !data) {
      data = getMockFallback(endpoint, params);
      fromFallback = true;
    }

    if (data) {
      // Daily shuffle for variety if it's a list response
      if (data.results && Array.isArray(data.results) && data.results.length > 0) {
        // Use the endpoint and daily seed to keep it consistent for the same day/row but shuffle across days
        data.results = seededShuffle([...data.results], dailySeed + endpoint);
      }
      
      // Only cache genuine live responses
      if (!fromFallback) {
        fetchCache[cacheKey] = data;
        try {
          sessionStorage.setItem(`tmdb_cache_${cacheKey}`, JSON.stringify(data));
        } catch (e) {}
      }

      return data;
    }

    return null;
  },

  getTrailer: async (id: number, type: 'movie' | 'tv' = 'movie') => {
    if (!id) return null;
    const data = await tmdb.fetch(`/${type}/${id}/videos`);
    if (data?.results && Array.isArray(data.results)) {
      const youtubeVideos = data.results.filter((v: any) => v.site === 'YouTube');
      const video = youtubeVideos.find((v: any) => v.type === 'Trailer') || 
                    youtubeVideos.find((v: any) => v.type === 'Teaser') ||
                    youtubeVideos.find((v: any) => v.type === 'Clip');
      return video ? video.key : null;
    }
    return null;
  },

  getTitleLogo: async (id: number, type: 'movie' | 'tv' = 'movie'): Promise<string | null> => {
    if (!id) return null;
    const key = `${type}-${id}`;
    try {
      const raw = sessionStorage.getItem('flixora-hero-logos');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed[key] === 'string') return parsed[key] || null;
      }
    } catch {}
    const data = await tmdb.fetch(`/${type}/${id}/images`, { include_image_language: 'en,null' });
    const logos = Array.isArray(data?.logos) ? data.logos : [];
    const pick = logos.find((l: any) => l.iso_639_1 === 'en') || logos[0];
    const filePath = pick?.file_path || null;
    if (filePath) {
      try {
        const raw = sessionStorage.getItem('flixora-hero-logos');
        const parsed = raw ? JSON.parse(raw) : {};
        parsed[key] = filePath;
        sessionStorage.setItem('flixora-hero-logos', JSON.stringify(parsed));
      } catch {}
    }
    return filePath;
  }
};
