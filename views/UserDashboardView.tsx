import React, { useState, useEffect } from 'react';
import { useAuth } from '../components/AuthContext';
import { db } from '../lib/firebase';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { Film, Clock, Search, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const UserDashboardView: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [watchlists, setWatchlists] = useState<any[]>([]);
  const [continueWatching, setContinueWatching] = useState<any[]>([]);
  const [recentSearches, setRecentSearches] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;

    const qWatch = query(collection(db, 'users', user.uid, 'watchlists'), orderBy('createdAt', 'desc'));
    const unsubWatch = onSnapshot(qWatch, (snapshot) => {
      setWatchlists(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    });

    const qCW = query(collection(db, 'users', user.uid, 'continueWatching'), orderBy('createdAt', 'desc'));
    const unsubCW = onSnapshot(qCW, (snapshot) => {
      setContinueWatching(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    });

    const qSearch = query(collection(db, 'users', user.uid, 'recentSearches'), orderBy('createdAt', 'desc'));
    const unsubSearch = onSnapshot(qSearch, (snapshot) => {
      setRecentSearches(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubWatch();
      unsubCW();
      unsubSearch();
    };
  }, [user]);

  if (!user) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-6 pt-28 text-white/50 text-sm tracking-wider uppercase">
        Sign in to view your library
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-6 md:px-12 pt-28 pb-24 space-y-12">
      <div className="flex flex-col sm:flex-row sm:items-center gap-6 pb-8 border-b border-white/[0.08]">
        <div className="w-16 h-16 rounded-2xl liquid-glass-card flex items-center justify-center text-2xl font-black overflow-hidden" style={{ color: 'var(--fluid-theme, #8B5CF6)' }}>
          {user.photoURL ? (
            <img src={user.photoURL} alt={user.displayName || 'User'} className="w-full h-full object-cover" />
          ) : (
            user.displayName?.[0] || user.email?.[0] || 'F'
          )}
        </div>
        <div className="flex-1">
          <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/40">Member Archive</span>
          <h1 className="text-3xl font-black tracking-tight text-white">{user.displayName || 'Viewer'}</h1>
          <p className="text-sm text-white/50">{user.email}</p>
        </div>
        <button
          onClick={() => navigate('/settings')}
          className="self-start sm:self-auto flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold uppercase tracking-widest text-white transition-colors"
        >
          <Settings size={14} /> Preferences
        </button>
      </div>

      <section className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-white/50">
          <Clock size={14} /> Continue Watching
        </div>
        {continueWatching.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {continueWatching.map((item) => (
              <div key={item.id} className="bg-[#111114] border border-white/[0.08] p-4 rounded-xl text-sm text-white/90">
                {item.title || `Title #${item.movieId || item.id}`}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-white/35">Nothing in progress yet.</p>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-white/50">
          <Film size={14} /> Watchlist
        </div>
        {watchlists.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {watchlists.map((item) => (
              <div key={item.id} className="bg-[#111114] border border-white/[0.08] p-4 rounded-xl text-sm font-medium text-white/90">
                {item.title || `Title #${item.movieId || item.id}`}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-white/35">Your watchlist is empty.</p>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-white/50">
          <Search size={14} /> Recent Searches
        </div>
        {recentSearches.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {recentSearches.map((item) => (
              <span key={item.id} className="bg-[#111114] border border-white/10 text-white/80 text-xs px-3.5 py-1.5 rounded-full">
                {item.query}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm text-white/35">No recent searches.</p>
        )}
      </section>
    </div>
  );
};
