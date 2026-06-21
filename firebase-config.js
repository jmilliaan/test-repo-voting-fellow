// Fill these in with your own Firebase project's web config.
// Firebase console -> Project settings -> General -> "Your apps" -> Web app -> SDK setup and configuration.
// See README.md for full step-by-step instructions.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const firebaseConfig = {

  apiKey: "AIzaSyCaCflANca8iosz--JkKXBeYHkyULku-_M",

  authDomain: "test-repo-fellow.firebaseapp.com",

  databaseURL: "https://test-repo-fellow-default-rtdb.firebaseio.com",

  projectId: "test-repo-fellow",

  storageBucket: "test-repo-fellow.firebasestorage.app",

  messagingSenderId: "252355099927",

  appId: "1:252355099927:web:6ec23ec1874905d4bacb52"

};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
