
import React, { useEffect } from 'react';
import { motion as m, AnimatePresence } from 'framer-motion';
import { Check, Lock, X, AlertCircle, DownloadCloud, UserCheck, Plus } from 'lucide-react';
import { useAuth } from './AuthContext';
import { useBrand } from './BrandContext';

const motion = m as any;

const ActionFeedback: React.FC = () => {
  const { actionFeedback, clearActionFeedback, setAuthModalOpen } = useAuth();
  const { config } = useBrand();

  useEffect(() => {
    if (actionFeedback && actionFeedback !== 'unauthenticated') {
      const timer = setTimeout(() => {
        clearActionFeedback();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [actionFeedback, clearActionFeedback]);

  return (
    <AnimatePresence>
      {actionFeedback && (
        <div className="fixed inset-0 z-[6000] flex items-center justify-center p-6 pointer-events-none">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm pointer-events-auto"
            onClick={clearActionFeedback}
          />

          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="relative w-full max-w-sm bg-[#141414] border border-white/10 rounded-[2.5rem] p-10 text-center shadow-[0_0_50px_rgba(0,0,0,0.5)] overflow-hidden pointer-events-auto"
          >
            <div 
              className="absolute -top-20 -left-20 w-40 h-40 rounded-full blur-[80px] opacity-20"
              style={{ backgroundColor: config.primary }}
            />

            <button onClick={clearActionFeedback} className="absolute top-6 right-6 p-2 text-white/20 hover:text-white transition-colors">
              <X size={20} />
            </button>

            {actionFeedback === 'unauthenticated' && (
              <div className="space-y-6">
                <div className="w-16 h-16 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center mx-auto text-white/40">
                  <Lock size={32} />
                </div>
                <div>
                  <h3 className="text-2xl font-[1000] text-white uppercase tracking-tighter mb-2">Sign in required</h3>
                  <p className="text-white/40 text-[11px] font-black uppercase tracking-widest leading-relaxed">Please sign in to save your progress and watchlist.</p>
                </div>
                <button onClick={() => { clearActionFeedback(); setAuthModalOpen(true); }} className="w-full py-4 bg-white text-black rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-xl transition-all">Sign In / Sign Up</button>
              </div>
            )}

            {(actionFeedback === 'watchlist-added' || actionFeedback === 'item-added-to-list') && (
              <div className="space-y-6">
                <div className="w-16 h-16 bg-zinc-800/50 border border-white/10 rounded-full flex items-center justify-center mx-auto text-green-400 shadow-inner">
                  <Check size={40} strokeWidth={3} />
                </div>
                <div>
                  <h3 className="text-xl font-black text-white uppercase tracking-tighter mb-1">
                    {actionFeedback === 'watchlist-added' ? 'Added to watchlist' : 'Added to list'}
                  </h3>
                  <p className="text-white/30 text-[9px] font-black uppercase tracking-[0.3em]">Synched to your profile</p>
                </div>
              </div>
            )}

            {actionFeedback === 'list-created' && (
              <div className="space-y-6">
                <div className="w-16 h-16 bg-zinc-800/50 border border-white/10 rounded-full flex items-center justify-center mx-auto text-blue-400 shadow-inner">
                  <Plus size={40} strokeWidth={3} />
                </div>
                <div>
                  <h3 className="text-xl font-black text-white uppercase tracking-tighter mb-1">List Created</h3>
                  <p className="text-white/30 text-[9px] font-black uppercase tracking-[0.3em]">New list added successfully</p>
                </div>
              </div>
            )}

            {actionFeedback === 'profile-updated' && (
              <div className="space-y-6">
                <div className="w-16 h-16 bg-green-500/10 border border-green-500/20 rounded-2xl flex items-center justify-center mx-auto text-green-500">
                  <UserCheck size={32} />
                </div>
                <div>
                  <h3 className="text-xl font-black text-white uppercase tracking-tighter mb-1">Successfully Updated</h3>
                  <p className="text-white/30 text-[9px] font-black uppercase tracking-[0.3em]">Successfully updated your profile</p>
                </div>
              </div>
            )}

            {actionFeedback === 'download-coming-soon' && (
              <div className="space-y-6">
                <div className="w-16 h-16 bg-[var(--primary)]/10 border border-[var(--primary)]/20 rounded-2xl flex items-center justify-center mx-auto text-[var(--primary)]">
                  <DownloadCloud size={32} />
                </div>
                <div>
                  <h3 className="text-xl font-black text-white uppercase tracking-tighter mb-1">Coming Soon</h3>
                  <p className="text-white/30 text-[9px] font-black uppercase tracking-[0.3em]">Offline viewing is in development</p>
                </div>
                <div className="p-3 bg-white/5 rounded-xl flex items-center gap-3 text-left">
                    <AlertCircle size={14} className="text-[var(--primary)] flex-shrink-0" />
                    <p className="text-[9px] font-bold text-white/40 uppercase tracking-widest">We are hand-crafting the ultimate offline experience.</p>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default ActionFeedback;
