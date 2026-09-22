"use client";

import { collection, getCountFromServer, query, where } from "firebase/firestore";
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
