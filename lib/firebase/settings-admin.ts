import {
  Timestamp,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { COLLECTIONS } from "./collections";
import { getDb } from "./app";
import {
  SETTINGS_DOC,
  parseSettings,
  type SiteSettings,
} from "../settings";

/**
 * Site settings, from the admin panel's side.
 *
 * Uses the SDK rather than REST because a write has to be authenticated as
 * the signed-in broker — the security rules only accept it from an account
 * with an admin grant. The public read path is the other file, and goes
 * through `fetch` so Next.js can cache it.
 */

export type SettingsRecord = {
  settings: SiteSettings;
  /** Null until somebody saves, and on a document written before this field. */
  updatedAt: Date | null;
  updatedBy: string | null;
  /**
   * Which keys the stored document actually holds.
   *
   * `parseSettings` fills every gap from `DEFAULT_SETTINGS`, which is what
   * keeps the form complete and the site working — and also what made the two
   * sources indistinguishable on screen. A broker looking at a WhatsApp
   * number had no way to tell whether they were reading what the site is
   * serving or what the repo would serve if the document vanished, and the
   * two are the same shape and often different numbers.
   *
   * So the raw key list travels alongside the parsed values, and the form
   * marks any field not in it. Keys only, never the raw values: what is
   * displayed is still the parsed, validated form.
   */
  storedKeys: ReadonlySet<string>;
};

function settingsRef() {
  return doc(getDb(), COLLECTIONS.settings, SETTINGS_DOC);
}

/**
 * Read the document once.
 *
 * A one-shot read rather than a live subscription, deliberately: this page is
 * a form. A snapshot landing mid-edit would either overwrite what the broker
 * is typing or be silently discarded, and neither is worth the freshness on a
 * document two people will never edit at the same minute.
 */
export async function readSettingsOnce(): Promise<SettingsRecord> {
  const snapshot = await getDoc(settingsRef());
  const data = snapshot.exists() ? snapshot.data() : {};

  return {
    // `parseSettings` fills every gap from the defaults, so a document that
    // does not exist yet still renders a complete, correct form.
    settings: parseSettings(data),
    updatedAt:
      data.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : null,
    updatedBy: typeof data.updatedBy === "string" ? data.updatedBy : null,
    /*
     * A key that exists but holds rubbish counts as absent, because that is
     * what it is once `parseSettings` has been over it: a phone number the
     * validator rejected is served from the repo exactly like one that was
     * never saved, and the form has to say so either way.
     */
    storedKeys: new Set(
      Object.entries(data)
        .filter(([, value]) => value !== null && value !== undefined && value !== "")
        .map(([key]) => key),
    ),
  };
}

/**
 * Save the whole document.
 *
 * `merge: true` so the stamp fields and anything a later version adds are not
 * dropped by an older form. The values written are the parsed ones, not the
 * raw form state — the same validation the public site reads through, so the
 * database cannot end up holding a rate the site would refuse to display.
 */
/**
 * Put the site back on the values in the repo.
 *
 * Deleting the document rather than writing `DEFAULT_SETTINGS` into it, and
 * the difference is not cosmetic: every read path already falls back to the
 * defaults when the document is absent, so removing it restores exactly the
 * state a fresh deployment is in — rather than a document that happens to
 * hold the same numbers and would then drift the day a default changes in
 * the repo.
 *
 * Needs `allow delete` on `settings/{settingId}`: a delete is a write with no
 * `request.resource`, so the key-list rule that guards saves cannot evaluate
 * it. See firestore.rules.
 */
export async function deleteSettings() {
  await deleteDoc(settingsRef());
}

export async function saveSettings(settings: SiteSettings, uid: string) {
  await setDoc(
    settingsRef(),
    {
      ...parseSettings(settings),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    },
    { merge: true },
  );
}
