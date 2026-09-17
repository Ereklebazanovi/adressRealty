/**
 * Firebase entry point.
 *
 * Import from `@/lib/firebase` rather than reaching into the files below, so
 * the wiring — which app, which config, which collection names — stays in one
 * place. The lead writer lives in `./leads` and is imported directly by the
 * API route, keeping Firestore out of any client bundle that only needs types.
 */
export { COLLECTIONS, type CollectionName } from "./collections";
export {
  firebaseConfig,
  isFirebaseConfigured,
  missingFirebaseKeys,
} from "./config";
export { getDb, getFirebaseApp } from "./app";
// Auth is NOT re-exported here: importing it would drag firebase/auth into
// every bundle that touches this barrel, the public site included. The admin
// imports `./auth` directly.
