"use client";

import {
  collection,
  getCountFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { COLLECTIONS } from "./collections";
import { getDb } from "./app";

/**
 * How much of today's allowance is already spent.
 *
 * Resend's free tier permits 100 messages a day across the whole account, and
 * the lead alerts draw on the same budget — a group send that emptied it
 * would take the enquiry notifications with it, silently, until midnight. So
 * the number goes on the screen beside the send button rather than being
 * discovered afterwards.
 *
 * ## What it counts, honestly
 *
 * Rows in `offers`, which is every message this panel has sent today: single
 * offers and group ones alike. It does **not** count the lead alerts, which
 * are written by a public endpoint and deliberately leave no row a broker
 * could read. So this is a floor on the day's usage, not the total — the
 * quota hint on screen says so.
 *
 * A more accurate number would mean asking Resend, which has no quota
 * endpoint, or keeping a counter of our own, which is a second source of
 * truth to get wrong. A floor that is visible beats a total that is not.
 */

/** Resend's free-tier ceiling, shared by everything this project sends. */
export const DAILY_QUOTA = 100;

/** Midnight in Tbilisi, which is when the office's day turns over. */
function startOfDayTbilisi(): Date {
  const now = new Date();
  // `en-CA` renders as YYYY-MM-DD, which is the one format Date parses the
  // same way everywhere.
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tbilisi",
  }).format(now);
  // Tbilisi is UTC+4 year-round: Georgia does not observe daylight saving, so
  // this offset is a constant rather than something to look up.
  return new Date(`${today}T00:00:00+04:00`);
}

/**
 * Today's count, or `null` when it cannot be read.
 *
 * `null` rather than 0, and the screen shows it as unknown rather than as
 * "nothing sent yet". The likeliest reason for a failure is that the security
 * rules have not been published, and reporting that as a comfortable zero is
 * how a broker would end up finding the real ceiling by hitting it.
 *
 * `getCountFromServer` is an aggregation: it returns the number without
 * downloading the documents, so this costs one read rather than one per
 * message sent today.
 */
export async function countOffersToday(): Promise<number | null> {
  try {
    const snapshot = await getCountFromServer(
      query(
        collection(getDb(), COLLECTIONS.offers),
        where("sentAt", ">=", startOfDayTbilisi()),
      ),
    );
    return snapshot.data().count;
  } catch {
    return null;
  }
}

/** One row of the sent log, as the history screen reads it. */
export type OfferRow = {
  id: string;
  to: string;
  projectName: string;
  planName: string | null;
  locale: string;
  sentByEmail: string | null;
  sentAt: Date | null;
  hasNote: boolean;
};

/**
 * How much history the screen holds.
 *
 * A single `orderBy(sentAt desc)` with no filter, exactly like the leads
 * table: the question this screen answers is "have we written to this person,
 * and what did we quote them", and both are answered by scanning recent rows.
 * When the log outgrows this the move is a `where('to', '==', …)` lookup from
 * the contact book, not a bigger limit.
 */
const HISTORY_LIMIT = 300;

function toDate(value: unknown): Date | null {
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as { toDate: unknown }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate();
  }
  return null;
}

const str = (value: unknown): string | null =>
  typeof value === "string" && value ? value : null;

/**
 * The emails sent to one address, for the client page. Equality only, sorted
 * here: an orderBy beside it would need one more composite index to deploy.
 */
export async function readOffersTo(email: string): Promise<{ projectName: string; sentAt: Date | null }[]> {
  const snapshot = await getDocs(query(collection(getDb(), COLLECTIONS.offers), where("to", "==", email), limit(50)));
  return snapshot.docs.map((document) => ({ projectName: str(document.data().projectName) ?? "", sentAt: toDate(document.data().sentAt) }))
    .sort((a, b) => (b.sentAt?.getTime() ?? 0) - (a.sentAt?.getTime() ?? 0));
}

/**
 * Subscribe to what has been sent, newest first.
 *
 * Live rather than fetched so a group send that finishes while the broker is
 * looking at this screen fills it in - the rows are written by `after()` on
 * the server, a moment behind the button.
 */
export function watchOffers(
  onRows: (rows: OfferRow[]) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    query(
      collection(getDb(), COLLECTIONS.offers),
      orderBy("sentAt", "desc"),
      limit(HISTORY_LIMIT),
    ),
    (snapshot) =>
      onRows(
        snapshot.docs.map((document) => {
          const data = document.data();
          return {
            id: document.id,
            to: str(data.to) ?? "",
            projectName: str(data.projectName) ?? "",
            planName: str(data.planName),
            locale: str(data.locale) ?? "",
            sentByEmail: str(data.sentByEmail),
            sentAt: toDate(data.sentAt),
            hasNote: data.hasNote === true,
          };
        }),
      ),
    onError,
  );
}
