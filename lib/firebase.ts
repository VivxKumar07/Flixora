import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const env = (import.meta as any).env || {};

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || "AIzaSyB1tzaIuwUnmH2ZznL4q50hR-2ZM26WPSA",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "flixoratv.firebaseapp.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "flixoratv",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "flixoratv.firebasestorage.app",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "1061212628719",
  appId: env.VITE_FIREBASE_APP_ID || "1:1061212628719:web:cfd855e7df7a7dc4dfdd1a"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

