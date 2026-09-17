import type { FirebaseOptions } from "firebase/app";

/**
 * The config once it has been validated.
 *
 * `FirebaseOptions` marks every field optional, which is right for the SDK
 * and wrong here: `firebaseConfig()` throws unless all six are present, so
 * callers that build a REST URL out of them should not have to re-narrow.
 */
export type ResolvedFirebaseConfig = Required<
  Pick<
    FirebaseOptions,
    | "apiKey"
    | "authDomain"
    | "projectId"
    | "storageBucket"
    | "messagingSenderId"
    | "appId"
  >
>;

/**
 * The web config, read from `NEXT_PUBLIC_FIREBASE_*`.
 *
 * `process.env.NEXT_PUBLIC_*` is inlined at build time, so each key is read as
 * a literal property access — a dynamic `process.env[name]` lookup would come
 * back `undefined` in the browser bundle.
 */
const env = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/**
 * True when every variable is present.
 *
 * Deliberately a check rather than a throw: the site is fully static and must
 * keep building — and keep rendering — on a machine that has no Firebase
 * credentials. Only the lead endpoint degrades, and it says so with a 503.
 */
export const isFirebaseConfigured = Object.values(env).every(
  (value) => typeof value === "string" && value.length > 0,
);

/** The keys that are missing, for a diagnostic that names the actual problem. */
export function missingFirebaseKeys() {
  return Object.entries(env)
    .filter(([, value]) => !value)
    .map(([key]) => key);
}

/**
 * The validated config. Throws if called while unconfigured, which
 * `isFirebaseConfigured` is there to prevent.
 */
export function firebaseConfig(): ResolvedFirebaseConfig {
  if (!isFirebaseConfigured) {
    throw new Error(
      `Firebase is not configured — missing: ${missingFirebaseKeys().join(", ")}`,
    );
  }
  return env as ResolvedFirebaseConfig;
}
