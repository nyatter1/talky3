import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getDatabase, type Database } from 'firebase/database';
import { getAnalytics, isSupported } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: (
    import.meta.env.VITE_FIREBASE_API_KEY ||
    'AIzaSyBRHvPZfdnWJRqB91eXvJsF0d02qRlV2BY'
  ).trim(),
  authDomain: (
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    'yapperv3.firebaseapp.com'
  ).trim(),
  databaseURL: (
    import.meta.env.VITE_FIREBASE_DATABASE_URL ||
    'https://yapperv3-default-rtdb.firebaseio.com'
  ).trim(),
  projectId: (
    import.meta.env.VITE_FIREBASE_PROJECT_ID ||
    'yapperv3'
  ).trim(),
  storageBucket: (
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    'yapperv3.firebasestorage.app'
  ).trim(),
  messagingSenderId: (
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    '873974642176'
  ).trim(),
  appId: (
    import.meta.env.VITE_FIREBASE_APP_ID ||
    '1:873974642176:web:1db337d7f5c3acf3768ae5'
  ).trim(),
  measurementId: (
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID ||
    'G-6KQ3CB849J'
  ).trim(),
};

const resolvedDatabaseUrl =
  firebaseConfig.databaseURL ||
  (firebaseConfig.projectId
    ? `https://${firebaseConfig.projectId}-default-rtdb.firebaseio.com`
    : '');

const resolvedFirebaseConfig = {
  ...firebaseConfig,
  ...(resolvedDatabaseUrl ? { databaseURL: resolvedDatabaseUrl } : {}),
};

export const isFirebaseConfigured = Boolean(
  resolvedFirebaseConfig.apiKey && resolvedDatabaseUrl,
);

export const firebaseApp: FirebaseApp | null = isFirebaseConfigured
  ? getApps().length > 0
    ? getApp()
    : initializeApp(resolvedFirebaseConfig)
  : null;

export const rtdb: Database | null = firebaseApp
  ? getDatabase(firebaseApp, resolvedDatabaseUrl || undefined)
  : null;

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
