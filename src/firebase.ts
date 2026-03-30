import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyC-qx4orThOE3BHpfBHFurJuZcD4rzxs8o",
  authDomain: "chat-3578d.firebaseapp.com",
  projectId: "chat-3578d",
  storageBucket: "chat-3578d.firebasestorage.app",
  messagingSenderId: "70822187059",
  appId: "1:70822187059:web:095d8486e0c9a96eba9346"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
