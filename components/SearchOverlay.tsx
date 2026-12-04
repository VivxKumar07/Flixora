
import React, { useState, useEffect, useRef } from 'react';
import { motion as m, AnimatePresence } from 'framer-motion';
import { Search, X, Star, Play, ChevronDown, Mic, Info, SearchX, Clock } from 'lucide-react';
import { tmdb } from '../lib/tmdb';
import { Movie } from '../types';

const motion = m as any;

interface SearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMovie: (movie: Movie) => void;
  onPlay: (movie: Movie, s?: number, e?: number) => void;
  startWithVoice?: boolean;
  onSearch?: (query: string, genreId: number | 'all') => void;
}

import RecordRTC from 'recordrtc';

const levenshtein = (a: string, b: string): number => {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = temp;
    }
  }
  return dp[n];
};

const getFuzzyRelevance = (query: string, title: string): number => {
  const q = query.toLowerCase().trim();
  const t = title.toLowerCase().trim();
  if (!q || !t) return 0;
  if (t === q) return 100;
  if (t.startsWith(q)) return 90;
  if (t.includes(q)) return 80;

  const fullDist = levenshtein(q, t);
  const fullScore = Math.max(0, 75 - fullDist * 10);

  const words = t.split(/[\s:,\-–—]+/).filter(Boolean);
  let bestWordScore = 0;
  for (const w of words) {
    const d = levenshtein(q, w);
    const s = Math.max(0, 72 - d * 14);
    if (s > bestWordScore) bestWordScore = s;
  }

  return Math.max(fullScore, bestWordScore);
};

const SearchOverlay: React.FC<SearchOverlayProps> = ({ isOpen, onClose, onSelectMovie, onPlay, startWithVoice, onSearch }) => {
  const [isFocused, setIsFocused] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'all' | 'movie' | 'tv' | 'anime'>('all');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem('recentSearches');
    if (saved) setRecentSearches(JSON.parse(saved));
  }, []);

  const addRecentSearch = (term: string) => {
    const updated = [term, ...recentSearches.filter(t => t !== term)].slice(0, 5);
    setRecentSearches(updated);
    localStorage.setItem('recentSearches', JSON.stringify(updated));
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    localStorage.removeItem('recentSearches');
  };

  const handleSearch = () => {
    if (query.trim().length >= 2) {
      addRecentSearch(query);
      if (onSearch) {
        onSearch(query, 'all');
        onClose();
      }
    }
  };

  const [genres, setGenres] = useState<Record<number, string>>({});
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const recorderRef = useRef<RecordRTC | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const fetchGenres = async () => {
      try {
        const [movieGenres, tvGenres] = await Promise.all([
          tmdb.fetch('/genre/movie/list'),
          tmdb.fetch('/genre/tv/list')
        ]);
        const genreMap: Record<number, string> = {};
        movieGenres?.genres?.forEach((g: any) => genreMap[g.id] = g.name);
        tvGenres?.genres?.forEach((g: any) => genreMap[g.id] = g.name);
        setGenres(genreMap);
      } catch (err) {
        console.error("Error fetching genres:", err);
      }
    };
    fetchGenres();
  }, []);

  const stopRecording = async () => {
    if (!recorderRef.current || !isListening) return;

    setIsListening(false);
    setIsTranscribing(true);

    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    recorderRef.current.stopRecording(async () => {
      (window as any).isFallingBack = false;
      const blob = recorderRef.current!.getBlob();
      
      // Cleanup stream
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }

      try {
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = async () => {
          try {
            const base64data = (reader.result as string).split(',')[1];
            const res = await fetch('/api/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ audioBase64: base64data, mimeType: 'audio/wav' })
            });
            if (!res.ok) throw new Error('Transcription request failed');
            const data = await res.json();
            const transcript = data.transcript?.trim();
            if (transcript) {
              setQuery(transcript);
              if (onSearch) {
                addRecentSearch(transcript);
                onSearch(transcript, 'all');
                onClose();
              }
            }
          } catch (err) {
            console.error("Gemini transcription error:", err);
          } finally {
            setIsTranscribing(false);
          }
        };
      } catch (err) {
        console.error("FileReader error:", err);
        setIsTranscribing(false);
      }
    });
  };

  const toggleListening = async () => {
    setMicError(null);
    console.log("Toggling listening, current state:", isListening);
    if (isListening) {
      if ((window as any).recognition) {
        console.log("Stopping Web Speech Recognition");
        (window as any).recognition.stop();
      } else {
        console.log("Stopping Gemini Recording");
        stopRecording();
      }
    } else {
      console.log("Starting Speech Recognition");
      startSpeechRecognition();
    }
  };

  const startRecording = async () => {
    (window as any).isFallingBack = true;
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setMicError("Your browser does not support audio recording.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      
      const recorder = new RecordRTC(stream, {
        type: 'audio',
        mimeType: 'audio/wav',
        recorderType: RecordRTC.StereoAudioRecorder,
        numberOfAudioChannels: 1,
        desiredSampRate: 16000,
      });

      recorder.startRecording();
      recorderRef.current = recorder;
      setIsListening(true);
      setMicError(null);

      // Silence Detection Logic
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioContextRef.current = audioContext;
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      let lastActiveTime = Date.now();
      const silenceThreshold = 15;
      const silenceDuration = 1500;

      const checkSilence = () => {
        if (!isListening && !recorderRef.current) return;
        
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i];
        }
        const average = sum / bufferLength;

        if (average > silenceThreshold) {
          lastActiveTime = Date.now();
        } else {
          if (Date.now() - lastActiveTime > silenceDuration) {
            stopRecording();
            return;
          }
        }
        
        if (audioContextRef.current) {
          requestAnimationFrame(checkSilence);
        }
      };

      checkSilence();

    } catch (err) {
      console.error("Failed to start recording:", err);
      setMicError("Microphone access denied or not found.");
      setIsListening(false);
    }
  };

  const startSpeechRecognition = () => {
    (window as any).isFallingBack = false;
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      console.log("SpeechRecognition not supported, falling back to Gemini recording");
      startRecording();
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsListening(true);
      setIsTranscribing(false);
    };

    recognition.onresult = (event: any) => {
      let finalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        }
      }

      if (finalTranscript) {
        setQuery(finalTranscript);
        if (onSearch) {
          addRecentSearch(finalTranscript);
          onSearch(finalTranscript, 'all');
          onClose();
        }
      }
    };

    recognition.onerror = (event: any) => {
      // Silently handle errors and fallback to Gemini recording
      // 'network' error is common and usually means the browser's speech service is unavailable
      setIsListening(false);
      if (event.error === 'network' || event.error === 'no-speech' || event.error === 'service-not-allowed' || event.error === 'not-allowed') {
        startRecording();
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    try {
      recognition.start();
      (window as any).recognition = recognition;
    } catch (err) {
      console.error("Failed to start recognition:", err);
      startRecording();
    }
  };

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
      document.body.style.overflow = 'hidden';
      
      if (startWithVoice) {
        setTimeout(startSpeechRecognition, 500);
      }
    } else {
      document.body.style.overflow = 'unset';
      setQuery('');
      setResults([]);
      setExpandedId(null);
      if (isListening) {
        if ((window as any).recognition) {
          (window as any).recognition.stop();
        } else {
          stopRecording();
        }
      }
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [isOpen, startWithVoice]);



  useEffect(() => {
    let cancelled = false;
    const search = async () => {
      const trimmed = query.trim();
      if (trimmed.length < 2) {
        setResults([]);
        return;
      }
      setLoading(true);
      try {
        const endpoint = filter === 'all' ? '/search/multi' : `/search/${filter === 'anime' ? 'multi' : filter}`;
        const mapRawResults = (rawList: any[]) => {
          let mapped = rawList
            .filter((item: any) => item.media_type !== 'person' && item.poster_path)
            .map((item: any) => {
              const isAnimeItem = item.genre_ids?.includes(16) &&
                (item.original_language === 'ja' || item.origin_country?.includes('JP'));

              const itemMediaType = item.media_type || (filter === 'all' ? (item.first_air_date ? 'tv' : 'movie') : (filter === 'anime' ? 'multi' : filter));

              return {
                id: item.id,
                tmdb_id: item.id,
                title: item.title || item.name || 'Untitled',
                poster: item.poster_path ? tmdb.getImage(item.poster_path, 'w342') : null,
                backdrop: item.backdrop_path ? tmdb.getImage(item.backdrop_path, 'w1280') : null,
                year: (item.release_date || item.first_air_date || '').split('-')[0] || 'N/A',
                release_date: item.release_date || item.first_air_date || '',
                rating: Number(item.vote_average?.toFixed(1)) || 0,
                popularity: Number(item.popularity) || 0,
                voteCount: Number(item.vote_count) || 0,
                type: isAnimeItem ? 'Anime' : (itemMediaType === 'tv' || item.first_air_date) ? 'TV Show' : 'Movie',
                media_type: itemMediaType,
                description: item.overview || '',
                genre_ids: item.genre_ids || []
              };
            });

          if (filter === 'anime') {
            mapped = mapped.filter((item: any) => item.type === 'Anime');
          } else if (filter === 'movie') {
            mapped = mapped.filter((item: any) => item.type === 'Movie');
          } else if (filter === 'tv') {
            mapped = mapped.filter((item: any) => item.type === 'TV Show');
          }
          return mapped;
        };

        const data = await tmdb.fetch(endpoint, { query: trimmed, include_adult: 'false' });
        if (cancelled) return;

        let processed = data?.results ? mapRawResults(data.results) : [];

        // Fuzzy fallback if strict TMDB search returned no results (e.g. 1-2 letter typos)
        if (processed.length === 0 && trimmed.length >= 3) {
          const fallbackQueries = new Set<string>();
          const words = trimmed.split(/\s+/).filter((w) => w.length >= 3);

          if (words.length > 1) {
            words.sort((a, b) => b.length - a.length);
            fallbackQueries.add(words[0]);
            if (words[1]) fallbackQueries.add(words[1]);
          } else {
            const prefixLen = Math.max(3, Math.ceil(trimmed.length * 0.6));
            if (prefixLen < trimmed.length) fallbackQueries.add(trimmed.slice(0, prefixLen));
            if (trimmed.length >= 4) fallbackQueries.add(trimmed.slice(0, trimmed.length - 1));
            if (trimmed.length >= 5) fallbackQueries.add(trimmed.slice(-Math.max(4, trimmed.length - 2)));
          }

          const fallbackResponses = await Promise.all(
            Array.from(fallbackQueries)
              .slice(0, 3)
              .map((fq) => tmdb.fetch(endpoint, { query: fq, include_adult: 'false' }).catch(() => null))
          );
          if (cancelled) return;

          const seen = new Set<string>();
          const combined: any[] = [];
          for (const res of fallbackResponses) {
            if (!res?.results) continue;
            for (const item of mapRawResults(res.results)) {
              const key = `${item.media_type}:${item.id}`;
              if (!seen.has(key)) {
                seen.add(key);
                combined.push(item);
              }
            }
          }
          processed = combined;
        }

        const qLower = trimmed.toLowerCase();
        processed = processed.sort((a: any, b: any) => {
          const aRel = getFuzzyRelevance(qLower, a.title);
          const bRel = getFuzzyRelevance(qLower, b.title);
          if (Math.abs(bRel - aRel) >= 5) return bRel - aRel;
          const aScore = a.popularity + Math.min(a.voteCount, 5000) * 0.02;
          const bScore = b.popularity + Math.min(b.voteCount, 5000) * 0.02;
          return bScore - aScore;
        });

        setResults(processed);
      } catch (err) {
        if (!cancelled) console.error("Search error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    const debounceTimer = setTimeout(search, 200);
    return () => {
      cancelled = true;
      clearTimeout(debounceTimer);
    };
  }, [query, filter]);

  const isUpcoming = (m: any) => {
    if (!m.release_date) return false;
    return new Date(m.release_date) > new Date();
  };

  const filterLabels: Record<typeof filter, string> = {
    all: 'All',
    movie: 'Movies',
    tv: 'TV Shows',
    anime: 'Anime',
  };
  const filters: Array<typeof filter> = ['all', 'movie', 'tv', 'anime'];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="search-overlay"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="search-dialog liquid-glass-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="search-heading">
              <div>
                <span className="search-kicker">Flixora Discovery</span>
                <h2>Find your next obsession</h2>
              </div>
              <button type="button" onClick={onClose} className="search-icon-button" aria-label="Close search">
                <X size={18} />
              </button>
            </div>

            <div className="search-toolbar">
              <div className={`search-field ${isFocused ? 'is-focused' : ''}`}>
                <button type="button" onClick={handleSearch} className="search-field-action" aria-label="Search">
                  <Search size={18} />
                </button>
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => setIsFocused(false)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSearch();
                  }}
                  placeholder="Search movies, shows or anime…"
                  className="search-input"
                />
                {query && (
                  <button type="button" onClick={() => setQuery('')} className="search-field-action subtle" aria-label="Clear search">
                    <X size={15} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleListening}
                  className={`search-mic ${isListening ? 'is-listening' : ''}`}
                  title={isListening ? 'Stop listening' : 'Voice search'}
                >
                  <Mic size={16} />
                </button>
              </div>

              <div className="search-filters">
                {filters.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={`search-filter-pill ${filter === f ? 'is-active' : ''}`}
                  >
                    {filterLabels[f]}
                  </button>
                ))}
              </div>
            </div>

            {micError && <p className="search-error">{micError}</p>}

            {(query.trim().length > 0 || recentSearches.length > 0) && (
              <div className="search-results">
                <div className="search-results-scroll custom-scrollbar">
                  {query.trim().length === 0 ? (
                    <div className="search-recent">
                      <div className="search-section-label">
                        <span>Recent searches</span>
                        <button type="button" onClick={clearRecentSearches}>Clear</button>
                      </div>
                      <div className="search-recent-grid">
                        {recentSearches.map((term) => (
                          <button
                            key={term}
                            type="button"
                            onClick={() => {
                              setQuery(term);
                              addRecentSearch(term);
                              if (onSearch) {
                                onSearch(term, 'all');
                                onClose();
                              }
                            }}
                            className="search-recent-chip"
                          >
                            <Clock size={14} />
                            <span className="truncate">{term}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="search-result-list">
                      {loading && (
                        <div className="search-state">
                          <div className="search-spinner" />
                          <p>Searching for “{query}”…</p>
                        </div>
                      )}
                      {!loading && results.length === 0 && (
                        <div className="search-state">
                          <SearchX size={30} />
                          <p>No results found for “{query}”</p>
                        </div>
                      )}
                      {!loading && results.map((movie) => (
                        <div
                          key={movie.id}
                          className={`search-result-card ${expandedId === movie.id ? 'is-expanded' : ''}`}
                        >
                          <button
                            type="button"
                            className="search-result-main"
                            onClick={() => setExpandedId(expandedId === movie.id ? null : movie.id)}
                          >
                            <div className="search-result-poster">
                              <img src={movie.poster || undefined} alt="" />
                            </div>
                            <div className="search-result-copy">
                              <h3>{movie.title}</h3>
                              <div className="search-result-meta">
                                <span className="search-type-tag">{movie.type}</span>
                                <span>{movie.year}</span>
                                <span className="search-meta-dot" />
                                <span className="search-rating"><Star size={10} fill="currentColor" /> {movie.rating}</span>
                                <span className="search-meta-dot" />
                                <span className="truncate">{genres[movie.genre_ids[0]] || 'Genre'}</span>
                              </div>
                            </div>
                            {isUpcoming(movie) && <span className="search-upcoming">Soon</span>}
                            <ChevronDown size={16} className={`search-result-chevron ${expandedId === movie.id ? 'rotate-180' : ''}`} />
                          </button>
                          <AnimatePresence>
                            {expandedId === movie.id && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="search-result-details"
                              >
                                <p>{movie.description || 'No description available for this title.'}</p>
                                <div className="search-result-actions">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      addRecentSearch(query);
                                      if (isUpcoming(movie)) onSelectMovie(movie);
                                      else onPlay(movie, 1, 1);
                                      onClose();
                                    }}
                                    className="search-play-button"
                                  >
                                    {isUpcoming(movie) ? <Info size={14} /> : <Play size={14} fill="currentColor" />}
                                    {isUpcoming(movie) ? 'Details' : 'Play now'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      addRecentSearch(query);
                                      onSelectMovie(movie);
                                      onClose();
                                    }}
                                    className="search-secondary-button"
                                  >
                                    <Info size={14} /> More info
                                  </button>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {query.trim().length > 0 && results.length > 0 && (
                  <div className="search-results-footer">
                    <button type="button" onClick={handleSearch}>
                      <Search size={14} /> Show all results for “{query}”
                    </button>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SearchOverlay;
