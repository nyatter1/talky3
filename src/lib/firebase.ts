import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getDatabase, type Database } from 'firebase/database';
import { getAnalytics, isSupported } from 'firebase/analytics';

interface OptionalFirebaseAppletConfig {
  apiKey?: string;
  authDomain?: string;
  databaseURL?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  measurementId?: string;
}

const optionalAppletConfigModules = import.meta.glob<{ default?: OptionalFirebaseAppletConfig }>(
  '../../firebase-applet-config.json',
  { eager: true },
);
const optionalAppletConfig: OptionalFirebaseAppletConfig =
  Object.values(optionalAppletConfigModules)[0]?.default ?? {};

const DEFAULT_PUBLIC_FIREBASE_CONFIG: Required<OptionalFirebaseAppletConfig> = {
  apiKey: 'AIzaSyBRHvPZfdnWJRqB91eXvJsF0d02qRlV2BY',
  authDomain: 'yapperv3.firebaseapp.com',
  databaseURL: 'https://yapperv3-default-rtdb.firebaseio.com',
  projectId: 'yapperv3',
  storageBucket: 'yapperv3.firebasestorage.app',
  messagingSenderId: '873974642176',
  appId: '1:873974642176:web:1db337d7f5c3acf3768ae5',
  measurementId: 'G-6KQ3CB849J',
};

function readPublicEnv(
  key: string,
  configField: keyof OptionalFirebaseAppletConfig,
  fallback = DEFAULT_PUBLIC_FIREBASE_CONFIG[configField],
): string {
  const viteVal = (import.meta.env as Record<string, string | undefined>)[key];
  const runtimeVal =
    typeof window !== 'undefined'
      ? (window as { __TALKY_RUNTIME_ENV__?: Record<string, string | undefined> })
          .__TALKY_RUNTIME_ENV__?.[key]
      : undefined;
  const fileVal = optionalAppletConfig[configField];
  return (viteVal || runtimeVal || fileVal || fallback).trim();
}

const firebaseConfig = {
  apiKey: readPublicEnv('VITE_FIREBASE_API_KEY', 'apiKey'),
  authDomain: readPublicEnv('VITE_FIREBASE_AUTH_DOMAIN', 'authDomain'),
  databaseURL: readPublicEnv('VITE_FIREBASE_DATABASE_URL', 'databaseURL'),
  projectId: readPublicEnv('VITE_FIREBASE_PROJECT_ID', 'projectId'),
  storageBucket: readPublicEnv('VITE_FIREBASE_STORAGE_BUCKET', 'storageBucket'),
  messagingSenderId: readPublicEnv('VITE_FIREBASE_MESSAGING_SENDER_ID', 'messagingSenderId'),
  appId: readPublicEnv('VITE_FIREBASE_APP_ID', 'appId'),
  measurementId: readPublicEnv('VITE_FIREBASE_MEASUREMENT_ID', 'measurementId'),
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

export const firebaseDatabaseUrl: string = resolvedDatabaseUrl;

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
