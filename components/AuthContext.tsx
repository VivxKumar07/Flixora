import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { auth, db } from '../lib/firebase';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, updateProfile, getRedirectResult } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';

interface CustomList {
  id: string;
  name: string;
  items: any[];
}

interface AuthContextType {
  user: any | null;
  watchlist: any[];
  customLists: CustomList[];
  continueWatching: any[];
  recentlyWatched: any[];
  actionFeedback: string | null;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  profileModalOpen: boolean;
  setProfileModalOpen: (open: boolean) => void;
  addToWatchlist: (movie: any) => void;
  removeFromWatchlist: (movieId: number) => void;
  createCustomList: (name: string) => void;
  addToList: (listId: string, movie: any) => void;
  removeFromList: (listId: string, movieId: number) => void;
  removeFromContinueWatching: (movieId: number) => void;
  clearWatchHistory: () => void;
  triggerActionFeedback: (type: string) => void;
  clearActionFeedback: () => void;
  triggerWatchlistAction: (movie?: any) => void;
  selectProfile: (profile: any) => void;
  logout: () => void;
  updateProgress: (movie: any, season: number, episode: number, progress: number) => void;
  updateUserProfile: (displayName: string, photoURL: string) => Promise<void>;
  syncSettingsToFirestore: (settings: any) => void;
  fetchSettingsFromFirestore: () => Promise<any>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<any | null>(null);
  const [watchlist, setWatchlist] = useState<any[]>([]);
  const [customLists, setCustomLists] = useState<CustomList[]>([]);
  const [continueWatching, setContinueWatching] = useState<any[]>([]);
  const [recentlyWatched, setRecentlyWatched] = useState<any[]>([]);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  useEffect(() => {
    getRedirectResult(auth).catch(error => {
      console.error("Redirect auth error:", error);
    });

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        // Fetch user data from DB
        try {
          const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
          if (userDoc.exists()) {
            const data = userDoc.data();
            setWatchlist(data.watchlist || []);
            setCustomLists(data.customLists || []);
            setContinueWatching(data.continueWatching || []);
            setRecentlyWatched(data.recentlyWatched || []);
          } else {
            // Document doesn't exist, create it
            await setDoc(doc(db, 'users', currentUser.uid), {
              email: currentUser.email,
              watchlist: [],
              customLists: [],
              continueWatching: [],
              recentlyWatched: []
            });
          }
        } catch (error) {
          console.error("Error fetching user data:", error);
        }
      } else {
        setWatchlist([]);
        setCustomLists([]);
        setContinueWatching([]);
        setRecentlyWatched([]);
      }
    });

    return unsubscribe;
  }, []);

  const syncToFirestore = async (update: Partial<{ watchlist: any[], customLists: CustomList[], continueWatching: any[], recentlyWatched: any[], settings: any }>) => {
    if (!user) return;
    try {
      await setDoc(doc(db, 'users', user.uid), update, { merge: true });
    } catch (error) {
      console.error("Error saving data:", error);
    }
  };

  const syncSettingsToFirestore = useCallback(async (settings: any) => {
    if (!user) return;
    try {
      await setDoc(doc(db, 'users', user.uid), { settings }, { merge: true });
    } catch (error) {
      console.error("Error saving settings:", error);
    }
  }, [user]);

  const fetchSettingsFromFirestore = useCallback(async () => {
    if (!user) return null;
    try {
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        return data.settings || null;
      }
    } catch (error) {
      console.error("Error fetching settings:", error);
    }
    return null;
  }, [user]);

  const updateUserProfile = useCallback(async (displayName: string, photoURL: string) => {
    if (!user) return;
    try {
      const userToUpdate = auth.currentUser || user;
      await updateProfile(userToUpdate, { displayName, photoURL });
      
      // Force React to recognize the updated user object or explicitly define properties
      const updatedUser = auth.currentUser;
      if (updatedUser) {
        setUser({ 
          ...updatedUser, 
          uid: updatedUser.uid,
          email: updatedUser.email,
          displayName: updatedUser.displayName, 
          photoURL: updatedUser.photoURL 
        });
      } else {
        setUser({ ...user, displayName, photoURL });
      }
      // Removed Firestore usage
    } catch (error) {
      console.error("Error updating profile:", error);
      throw error;
    }
  }, [user]);

  const addToWatchlist = useCallback((movie: any) => {
    setWatchlist(prev => {
      if (prev.find(m => m.id === movie.id)) return prev;
      const next = [...prev, movie];
      syncToFirestore({ watchlist: next });
      return next;
    });
    setActionFeedback('watchlist-added');
  }, [user]);

  const removeFromWatchlist = useCallback((movieId: number) => {
    setWatchlist(prev => {
      const next = prev.filter(m => m.id !== movieId);
      syncToFirestore({ watchlist: next });
      return next;
    });
  }, [user]);

  const createCustomList = useCallback((name: string) => {
    const newList: CustomList = {
      id: Math.random().toString(36).substr(2, 9),
      name,
      items: []
    };
    setCustomLists(prev => {
      const next = [...prev, newList];
      syncToFirestore({ customLists: next });
      return next;
    });
    setActionFeedback('list-created');
  }, [user]);

  const addToList = useCallback((listId: string, movie: any) => {
    setCustomLists(prev => {
      const next = prev.map(list => {
        if (list.id === listId) {
          if (list.items.find(m => m.id === movie.id)) return list;
          return { ...list, items: [...list.items, movie] };
        }
        return list;
      });
      syncToFirestore({ customLists: next });
      return next;
    });
    setActionFeedback('item-added-to-list');
  }, [user]);

  const removeFromList = useCallback((listId: string, movieId: number) => {
    setCustomLists(prev => {
      const next = prev.map(list => {
        if (list.id === listId) {
          return { ...list, items: list.items.filter(m => m.id !== movieId) };
        }
        return list;
      });
      syncToFirestore({ customLists: next });
      return next;
    });
  }, [user]);

  const removeFromContinueWatching = useCallback((movieId: number) => {
    const idStr = String(movieId);
    
    setContinueWatching(prevCW => {
      const nextCW = prevCW.filter(m => String(m.id) !== idStr);
      
      setRecentlyWatched(prevRW => {
        const nextRW = prevRW.filter(m => String(m.id) !== idStr);
        
        // Sync both together to Firestore seamlessly
        syncToFirestore({ 
          continueWatching: nextCW,
          recentlyWatched: nextRW 
        });
        
        return nextRW;
      });
      
      return nextCW;
    });
  }, [syncToFirestore]);

  const clearWatchHistory = useCallback(() => {
    setContinueWatching([]);
    setRecentlyWatched([]);
    syncToFirestore({ continueWatching: [], recentlyWatched: [] });
    setActionFeedback('watch-history-cleared');
  }, [syncToFirestore]);

  const triggerActionFeedback = useCallback((type: string) => {
    setActionFeedback(type);
  }, []);

  const clearActionFeedback = useCallback(() => {
    setActionFeedback(null);
  }, []);

  const triggerWatchlistAction = useCallback((movie?: any) => {
    if (movie) {
      addToWatchlist(movie);
    } else {
      setActionFeedback('watchlist-added');
    }
  }, [addToWatchlist]);

  const selectProfile = useCallback((profile: any) => {
    // Left empty for now
  }, []);

  const logout = useCallback(() => {
    signOut(auth);
  }, []);

  const updateProgress = useCallback((movie: any, season: number, episode: number, progress: number) => {
    setContinueWatching(prevCW => {
      const filteredCW = prevCW.filter(m => String(m.id) !== String(movie.id));
      const updatedItem = {
        ...movie,
        lastPlayedSeason: season,
        lastPlayedEpisode: episode,
        progressPercent: progress,
        updatedAt: Date.now()
      };
      const nextCW = [updatedItem, ...filteredCW].slice(0, 20); // Keep top 20
      
      setRecentlyWatched(prevRW => {
        const filteredRW = prevRW.filter(m => String(m.id) !== String(movie.id));
        const nextRW = [movie, ...filteredRW].slice(0, 10);
        
        syncToFirestore({ 
          continueWatching: nextCW,
          recentlyWatched: nextRW
        });
        
        return nextRW;
      });

      return nextCW;
    });
  }, [user, syncToFirestore]);

  const value = {
    user,
    watchlist,
    customLists,
    continueWatching,
    recentlyWatched,
    actionFeedback,
    authModalOpen,
    setAuthModalOpen,
    profileModalOpen,
    setProfileModalOpen,
    addToWatchlist,
    removeFromWatchlist,
    createCustomList,
    addToList,
    removeFromList,
    removeFromContinueWatching,
    clearWatchHistory,
    triggerActionFeedback,
    clearActionFeedback,
    triggerWatchlistAction,
    selectProfile,
    logout,
    updateProgress,
    updateUserProfile,
    syncSettingsToFirestore,
    fetchSettingsFromFirestore,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
