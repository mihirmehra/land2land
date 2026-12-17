import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app"
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth"

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: "land2land-b3657.firebaseapp.com",
  projectId: "land2land-b3657",
  storageBucket: "land2land-b3657.firebasestorage.app",
  messagingSenderId: "615467175042",
  appId: "1:615467175042:web:2957dc5f241ce3e93ab89b",
}

// Only initialize Firebase when all required env vars are present
export const isFirebaseConfigured = !!(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId
)

let app: FirebaseApp | null = null
let auth: Auth | null = null
let googleProvider: GoogleAuthProvider | null = null

if (isFirebaseConfigured) {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp()
  auth = getAuth(app)
  googleProvider = new GoogleAuthProvider()
  googleProvider.addScope("email")
  googleProvider.addScope("profile")
}

export { auth, googleProvider }
export default app
