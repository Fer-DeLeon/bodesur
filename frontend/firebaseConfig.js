// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDOKmpY4kuccpXzW4Z8DrzFg7AycWc5m7A",
  authDomain: "tfi-2026-restaurante.firebaseapp.com",
  projectId: "tfi-2026-restaurante",
  storageBucket: "tfi-2026-restaurante.firebasestorage.app",
  messagingSenderId: "392620379559",
  appId: "1:392620379559:web:c30a0458cd65b4db833a82",
  measurementId: "G-VR3X5B7K6D"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
