/* firebase.js — Firebase app / auth / db initialization */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, onAuthStateChanged, signOut }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, deleteField, addDoc, collection,
  onSnapshot, writeBatch, serverTimestamp, Timestamp, query, orderBy, arrayUnion, arrayRemove }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAQs5k6xcLsknD_mfq_cZP_biL6cgKgAwc",
  authDomain: "christmaswishlist-2623e.firebaseapp.com",
  projectId: "christmaswishlist-2623e",
  storageBucket: "christmaswishlist-2623e.firebasestorage.app",
  messagingSenderId: "115133793714",
  appId: "1:115133793714:web:4c85e179988efaa24fd0ab",
  measurementId: "G-P5894224QF"
};

const fb = initializeApp(firebaseConfig);
const auth = getAuth(fb);
const db = getFirestore(fb);
const googleProvider = new GoogleAuthProvider();

export {
  auth, db, googleProvider, firebaseConfig,
  GoogleAuthProvider, signInWithPopup, signInWithRedirect, onAuthStateChanged, signOut,
  doc, getDoc, setDoc, updateDoc, deleteDoc, deleteField, addDoc, collection,
  onSnapshot, writeBatch, serverTimestamp, Timestamp, query, orderBy, arrayUnion, arrayRemove
};