import { getAuth, type Auth } from "firebase/auth";
import { getFirebaseApp } from "./app";

/**
 * Firebase Auth handle for the admin panel.
 *
 * Kept in its own module so the public site never pulls `firebase/auth` into
 * its bundle — nothing on the visitor-facing pages signs in, and the auth SDK
 * is the largest single piece of Firebase.
 *
 * Persistence is left at the SDK default (`browserLocalPersistence`), so a
 * broker stays signed in across reloads and browser restarts rather than
 * logging in every morning.
 */
export function getFirebaseAuth(): Auth {
  return getAuth(getFirebaseApp());
}
