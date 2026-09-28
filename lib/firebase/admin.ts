import "server-only";

import { cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

/**
 * A read-only service account, scoped in IAM rather than by Firestore rules.
 * Vercel holds the JSON as a Sensitive server variable. Never load it into a
 * client module, and never print parse errors: JSON parse exceptions include
 * source snippets on some runtimes, which could disclose the private key.
 */
const APP_NAME = "vip-reader";

export function privilegedDb() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is missing");

  let account: { project_id?: string; client_email?: string; private_key?: string };
  try {
    account = JSON.parse(raw) as typeof account;
  } catch {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is malformed");
  }
  if (
    account.project_id !== "adressrealty-72be6" ||
    !account.client_email?.endsWith("@adressrealty-72be6.iam.gserviceaccount.com") ||
    !account.private_key?.includes("BEGIN PRIVATE KEY")
  ) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON does not match this project");
  }

  const app = getApps().some((candidate) => candidate.name === APP_NAME)
    ? getApp(APP_NAME)
    : initializeApp(
        { credential: cert({ projectId: account.project_id, clientEmail: account.client_email, privateKey: account.private_key }) },
        APP_NAME,
      );
  return getFirestore(app);
}
