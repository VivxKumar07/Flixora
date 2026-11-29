
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Check, Bookmark, ListVideo } from 'lucide-react';
import { useAuth } from './AuthContext';

interface AddToListMenuProps {
  movie: any;
  isOpen: boolean;
  onClose: () => void;
  placement?: 'top' | 'bottom';
}

export const AddToListMenu: React.FC<AddToListMenuProps> = ({ movie, isOpen, onClose, placement = 'bottom' }) => {
  const [newListName, setNewListName] = useState('');
  const [isCreatingList, setIsCreatingList] = useState(false);
  const { watchlist, customLists, triggerWatchlistAction, addToList, createCustomList } = useAuth();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose]);

  const isInWatchlist = watchlist.some(m => m.id === movie.id);

  const handleCreateList = (e: React.FormEvent) => {
    e.preventDefault();
    if (newListName.trim()) {
      createCustomList(newListName.trim());
      setNewListName('');
      setIsCreatingList(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          ref={menuRef}
          initial={{ opacity: 0, y: placement === 'bottom' ? 10 : -10, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: placement === 'bottom' ? 10 : -10, scale: 0.95 }}
          className={`absolute ${placement === 'bottom' ? 'top-full mt-3' : 'bottom-full mb-3'} left-0 w-64 bg-[#141414] border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-[500] py-2`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-4 py-2 border-b border-white/5">
            <p className="text-xs font-black text-white/50 uppercase tracking-widest">Add to List</p>
          </div>
          
          <div className="max-h-60 overflow-y-auto custom-scrollbar scroll-indicator-y py-1">
            <button 
              onClick={() => {
                triggerWatchlistAction(movie);
                onClose();
              }}
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors text-sm font-bold text-white group"
            >
              <div className="flex items-center gap-3">
                <Bookmark size={16} className={isInWatchlist ? "text-green-400" : "text-white/40"} />
                <span>Watchlist</span>
              </div>
              {isInWatchlist && <Check size={16} className="text-green-400" />}
            </button>

            {customLists.map(list => {
              const isInList = list.items.some(m => m.id === movie.id);
              return (
                <button 
                  key={list.id}
                  onClick={() => {
                    addToList(list.id, movie);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors text-sm font-bold text-white"
                >
                  <div className="flex items-center gap-3">
                    <ListVideo size={16} className={isInList ? "text-green-400" : "text-white/40"} />
                    <span>{list.name}</span>
                  </div>
                  {isInList && <Check size={16} className="text-green-400" />}
                </button>
              );
            })}
            
            {customLists.length === 0 && !isCreatingList && (
              <div className="px-4 py-6 text-center">
                <p className="text-xs font-medium text-white/30 italic">No lists yet. Create one below!</p>
              </div>
            )}
          </div>

          <div className="px-2 pt-1 border-t border-white/5">
            {isCreatingList ? (
              <form onSubmit={handleCreateList} className="flex flex-col gap-2 p-2">
                <input 
                  autoFocus
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  placeholder="List name..."
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-white/20"
                />
                <div className="flex gap-2">
                  <button type="button" onClick={() => setIsCreatingList(false)} className="flex-1 py-1.5 rounded-md bg-white/5 text-[10px] font-bold text-white/60 hover:bg-white/10 transition-colors uppercase">Cancel</button>
                  <button type="submit" className="flex-1 py-1.5 rounded-md bg-white text-[10px] font-bold text-black hover:bg-zinc-200 transition-colors uppercase">Create</button>
                </div>
              </form>
            ) : (
              <button 
                onClick={() => setIsCreatingList(true)}
                className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors text-xs font-bold text-white/60 hover:text-white"
              >
                <Plus size={16} />
                <span>Create New List</span>
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
