// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBdInLD1xYCejnfoizJ2qvuznZEZLM7o8k",
  authDomain: "telegram-bot-d6f8c.firebaseapp.com",
  projectId: "telegram-bot-d6f8c",
  storageBucket: "telegram-bot-d6f8c.appspot.com",
  messagingSenderId: "630901014319",
  appId: "1:630901014319:web:d01dd577003cd253076bda",
};

// Initialize Firebase
export const firebase = initializeApp(firebaseConfig);
export const db = getFirestore(firebase);
export const storage = getStorage(firebase);
