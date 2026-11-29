
import React, { useState } from 'react';
import { motion as m, AnimatePresence } from 'framer-motion';
import { Plus, Dices, List, X } from 'lucide-react';
import { useAuth } from '../components/AuthContext';
import { tmdb } from '../lib/tmdb';

interface MyListViewProps {
  onBack: () => void;
}

const MyListView: React.FC<MyListViewProps> = () => {
  const { watchlist, customLists, createCustomList, removeFromWatchlist, removeFromList } = useAuth();
  const [isCreating, setIsCreating] = useState(false);
  const [listName, setListName] = useState('');
  const [activeListId, setActiveTabId] = useState<string>('watchlist');

  const randomNames = [
    'Binge Worthy', 'Weekend Chill', 'Action Packed',
    'Late Night Vibe', 'Old Classics', 'Must Watch',
    'Rainy Day Movies', 'Heart Warmers'
  ];

  const handleRandomize = () => {
    const randomName = randomNames[Math.floor(Math.random() * randomNames.length)];
    setListName(randomName);
  };

  const handleCreate = () => {
    if (listName.trim()) {
      createCustomList(listName.trim());
      setListName('');
      setIsCreating(false);
    }
  };

  const activeList = activeListId === 'watchlist'
    ? { name: 'Watchlist', items: watchlist }
    : customLists.find(l => l.id === activeListId);

  const totalItems = watchlist.length + customLists.reduce((acc, l) => acc + l.items.length, 0);

  return (
    <div className="my-list-view min-h-screen px-4 pb-32 pt-32 md:px-16">
      <div className="mx-auto max-w-[1400px]">
        <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <m.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <span className="eyebrow-label">Your library</span>
            <h1 className="mt-2 text-4xl font-black tracking-tight text-white md:text-5xl">My Lists</h1>
            <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white/40 md:text-xs">
              {customLists.length + 1} lists · {totalItems} saved titles
            </p>
          </m.div>

          <m.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setIsCreating(prev => !prev)}
            className={`my-list-new-button ${isCreating ? 'is-active' : ''}`}
          >
            {isCreating ? <X size={17} /> : <Plus size={17} />}
            {isCreating ? 'Close' : 'New list'}
          </m.button>
        </div>

        <div className="my-list-tabs">
          <button
            type="button"
            onClick={() => setActiveTabId('watchlist')}
            className={activeListId === 'watchlist' ? 'is-active' : ''}
          >
            <List size={14} /> Watchlist <span>{watchlist.length}</span>
          </button>
          {customLists.map(list => (
            <button
              key={list.id}
              type="button"
              onClick={() => setActiveTabId(list.id)}
              className={activeListId === list.id ? 'is-active' : ''}
            >
              {list.name} <span>{list.items.length}</span>
            </button>
          ))}
        </div>

        <AnimatePresence>
          {isCreating && (
            <m.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              className="my-list-create-panel liquid-glass-card"
            >
              <div>
                <span className="eyebrow-label">New collection</span>
                <h2 className="mt-1 text-lg font-bold text-white">Give this list a name</h2>
              </div>
              <div className="my-list-create-controls">
                <div className="my-list-input-wrap">
                  <input
                    type="text"
                    value={listName}
                    onChange={(e) => setListName(e.target.value)}
                    placeholder="e.g. Rainy Day Movies"
                    autoFocus
                    onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                  />
                  <button type="button" onClick={handleRandomize} aria-label="Suggest a list name" title="Suggest a name">
                    <Dices size={18} />
                  </button>
                </div>
                <button type="button" onClick={handleCreate} className="my-list-create-button" disabled={!listName.trim()}>
                  Create list
                </button>
              </div>
            </m.div>
          )}
        </AnimatePresence>

        {activeList && activeList.items.length > 0 ? (
          <div className="my-list-grid">
            <AnimatePresence mode="popLayout">
              {activeList.items.map((movie, idx) => (
                <m.div
                  key={movie.id}
                  layout
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  transition={{ duration: 0.35, delay: Math.min(idx, 12) * 0.03 }}
                  className="my-list-card group"
                >
                  <div className="my-list-poster">
                    <img src={tmdb.getImage(movie.poster, 'w500')} alt={movie.title} loading="lazy" />
                    <button
                      type="button"
                      onClick={() => {
                        if (activeListId === 'watchlist') removeFromWatchlist(movie.id);
                        else removeFromList(activeListId, movie.id);
                      }}
                      aria-label={`Remove ${movie.title}`}
                    >
                      <X size={18} />
                    </button>
                  </div>
                  <div className="my-list-card-copy">
                    <h3>{movie.title}</h3>
                    <p>{movie.year} · {movie.type}</p>
                  </div>
                </m.div>
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <m.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="my-list-empty liquid-glass-card"
          >
            <div className="my-list-empty-icon"><List size={38} /></div>
            <h2>{activeList?.name === 'Watchlist' ? 'Your watchlist is empty' : `Nothing in ${activeList?.name || 'this list'}`}</h2>
            <p>
              Save a title from any poster to build a collection that is ready when you are.
            </p>
          </m.div>
        )}
      </div>
    </div>
  );
};

export default MyListView;
