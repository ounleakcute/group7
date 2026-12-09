
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyB5TaKdvXX2KvtPMbiCnwjCMh8v9X0OnYU",
  authDomain: "lonline-e3d92.firebaseapp.com",
  projectId: "lonline-e3d92",
  storageBucket: "lonline-e3d92.firebasestorage.app",
  messagingSenderId: "632554484005",
  appId: "1:632554484005:web:26477447506aa40dbf6acc",
  measurementId: "G-39ZXY4R6E7"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Firebase services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;
