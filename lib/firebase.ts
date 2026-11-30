import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyB1tzaIuwUnmH2ZznL4q50hR-2ZM26WPSA",
  authDomain: "flixoratv.firebaseapp.com",
  projectId: "flixoratv",
  storageBucket: "flixoratv.firebasestorage.app",
  messagingSenderId: "1061212628719",
  appId: "1:1061212628719:web:cfd855e7df7a7dc4dfdd1a"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

