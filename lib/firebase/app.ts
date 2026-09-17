import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getFirestore, type Firestore } from "firebase/firestore";
import { firebaseConfig } from "./config";

/** The one app instance this project ever creates. */
const APP_NAME = "address-realty";

/**
 * Firebase app singleton.
 *
 * `initializeApp` throws on a duplicate name, and in dev the module graph is
 * re-evaluated on every hot reload — so the registry is the source of truth
 * rather than a module-level variable, which HMR would discard.
 */
export function getFirebaseApp(): FirebaseApp {
  const existing = getApps().find((app) => app.name === APP_NAME);
  if (existing) return existing;
  return initializeApp(firebaseConfig(), APP_NAME);
}

/**
 * Firestore handle. `getFirestore` is itself memoised per app, so this stays a
 * cheap call and needs no cache of its own.
 */
export function getDb(): Firestore {
  return getFirestore(getFirebaseApp());
}
