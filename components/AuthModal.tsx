import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Mail, Lock, Loader2, Eye, EyeOff } from 'lucide-react';
import { auth } from '../lib/firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signInWithPopup, signInWithRedirect, GoogleAuthProvider, sendEmailVerification, signOut } from 'firebase/auth';
import { useAuth } from './AuthContext';
import { useBrand } from './BrandContext';

export const AuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen } = useAuth();
  const { config } = useBrand();

  const [mode, setMode] = useState<'login' | 'signup' | 'verification-sent'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'signup') {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        await sendEmailVerification(userCredential.user);
        await signOut(auth);
        setVerificationEmail(email);
        setMode('verification-sent');
      } else {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        if (!userCredential.user.emailVerified) {
          await signOut(auth);
          setVerificationEmail(email);
          setMode('verification-sent');
          setError('Please verify your email to continue.');
        } else {
          setAuthModalOpen(false);
          resetForm();
        }
      }
    } catch (err: any) {
      if (mode === 'login') {
        setError('Email or password is incorrect');
      } else {
        if (err.code === 'auth/email-already-in-use') {
          setError('User already exists. Please sign in');
        } else {
          setError(err.message || 'An error occurred');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    let isRedirecting = false;
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      
      // Update state after successful popup
      setError('');
      setLoading(true);
      setAuthModalOpen(false);
      resetForm();
    } catch (err: any) {
      console.error("Firebase Auth Error:", err);
      if (err.code === 'auth/popup-blocked') {
        isRedirecting = true;
        setError('Popup blocked by browser. Redirecting to Google login securely...');
        const provider = new GoogleAuthProvider();
        await signInWithRedirect(auth, provider);
      } else {
        setError(err.message || 'Google sign-in failed');
      }
    } finally {
      if (!isRedirecting) {
        setLoading(false);
      }
    }
  };

  const resetForm = () => {
    setEmail('');
    setPassword('');
    setError('');
    setMode('login');
  };

  const handleClose = () => {
    setAuthModalOpen(false);
    setTimeout(resetForm, 300); // Reset after closing animation
  };

  if (!authModalOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[6000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-[#141414] border border-white/10 rounded-2xl p-8 max-w-md w-full relative overflow-hidden"
        >
          {/* Decorative gradients */}
          <div 
            className="absolute top-0 left-0 w-full h-1" 
            style={{ background: `linear-gradient(to right, ${config.primary}, ${config.accent || 'transparent'})` }}
          />
          <div 
            className="absolute top-0 right-0 w-64 h-64 blur-[100px] rounded-full pointer-events-none" 
            style={{ backgroundColor: config.primary, opacity: 0.1 }}
          />
          
          <button
            onClick={handleClose}
            className="absolute top-6 right-6 text-white/50 hover:text-white transition-colors p-2 rounded-full hover:bg-white/5"
          >
            <X size={20} />
          </button>

          <div className="mb-8">
            <h2 className="text-3xl font-bold text-white mb-2 tracking-tight">
              {mode === 'login' 
                ? 'Welcome back' 
                : mode === 'signup' 
                  ? 'Dive into the amazing world of flixora' 
                  : 'Check your email'}
            </h2>
            <p className="text-white/50">
              {mode === 'login' 
                ? 'We are happy to see you back' 
                : mode === 'signup' 
                  ? 'Sign up to sync your watch history and lists across devices.'
                  : `We have sent you a verification email to ${verificationEmail}. Please verify it and log in.`}
            </p>
          </div>

          {mode === 'verification-sent' ? (
            <button
              onClick={() => { setMode('login'); setError(''); }}
              className="w-full text-white font-bold text-lg py-3.5 rounded-xl hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center mt-6"
              style={{ backgroundColor: config.primary }}
            >
              Log In
            </button>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-500 text-sm p-3 rounded-lg flex items-center">
                  {error}
                </div>
              )}

              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-white/40 group-focus-within:text-white/80 transition-colors">
                  <Mail size={18} />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  required
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-white placeholder-white/30 focus:outline-none focus:border-white/30 focus:bg-white/10 transition-all font-medium"
                />
              </div>

              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-white/40 group-focus-within:text-white/80 transition-colors">
                  <Lock size={18} />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  required
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-3.5 pl-11 pr-12 text-white placeholder-white/30 focus:outline-none focus:border-white/30 focus:bg-white/10 transition-all font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-white/40 hover:text-white/80 transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading || !email || !password}
                className="w-full text-white font-bold text-lg py-3.5 rounded-xl hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center mt-6"
                style={{ backgroundColor: config.primary }}
              >
                {loading ? <Loader2 className="w-6 h-6 animate-spin text-white" /> : (mode === 'login' ? 'Log In' : 'Sign Up')}
              </button>
              
              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-white/10"></div>
                <span className="flex-shrink-0 mx-4 text-white/40 text-sm">or</span>
                <div className="flex-grow border-t border-white/10"></div>
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full bg-white text-black font-bold text-lg py-3.5 rounded-xl hover:bg-white/90 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                Continue with Google
              </button>
              
              <div className="text-center pt-2">
                <button 
                  type="button" 
                  onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
                  className="text-white/60 hover:text-white transition-colors"
                  disabled={loading}
                >
                  {mode === 'login' ? "Don't have an account? Sign Up" : "Already have an account?"}
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
