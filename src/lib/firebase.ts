import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getDatabase, type Database } from 'firebase/database';
import { getAnalytics, isSupported } from 'firebase/analytics';

const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    'AIzaSyBRHvPZfdnWJRqB91eXvJsF0d02qRlV2BY',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'yapperv3.firebaseapp.com',
  databaseURL:
    import.meta.env.VITE_FIREBASE_DATABASE_URL ||
    'https://yapperv3-default-rtdb.firebaseio.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'yapperv3',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'yapperv3.firebasestorage.app',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '873974642176',
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    '1:873974642176:web:1db337d7f5c3acf3768ae5',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-6KQ3CB849J',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.databaseURL,
);

export const firebaseApp: FirebaseApp | null = isFirebaseConfigured
  ? getApps().length > 0
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

export const rtdb: Database | null = firebaseApp ? getDatabase(firebaseApp) : null;

if (
  typeof window !== 'undefined' &&
  firebaseApp &&
  firebaseConfig.measurementId &&
  firebaseConfig.apiKey
) {
  isSupported()
    .then((supported) => {
      if (supported) {
        getAnalytics(firebaseApp);
      }
    })
    .catch(() => {
      // Ignore analytics errors in restricted contexts
    });
}
