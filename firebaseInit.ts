import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  // CRITICAL: This matches your Google Cloud Console "Browser key" ending in WLVns
  apiKey: "AIzaSyCm2wmAOWk-lgIZJjWjVRtb9yX2Hp7WLVs",
  authDomain: "taxly-32a65.firebaseapp.com",
  projectId: "taxly-32a65",
  storageBucket: "taxly-32a65.firebasestorage.app",
  messagingSenderId: "318349576592",
  appId: "1:318349576592:web:1fdb9eb6e6b3184eb04b15",
  measurementId: "G-WTTS4JLMJ9"
};

// Initialize App (prevent dual-initialization)
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Initialize Firestore (Standard Mode)
export const db = getFirestore(app);

export default app;