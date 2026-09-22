"use client";

import { useEffect, useState } from "react";
import { Check, UserPlus } from "lucide-react";
import {
  addContact,
  contactExists,
} from "@/lib/firebase/contacts-admin";
import type { LeadRow } from "@/lib/firebase/leads-admin";
import { normalizeEmail } from "@/lib/contacts";
import { isLocale } from "@/lib/i18n";
import { ui } from "./copy";
import { useAuth } from "./auth-provider";

/**
 * Turning one lead into a contact.
 *
 * The whole point of the optional email field on the public forms arrives
 * here, in one click. A form lead already carries everything the contact book
 * needs and cannot otherwise obtain:
 *
 *  - the address, given voluntarily
 *  - the name, as the visitor typed it
 *  - `consent`, which is the only record of whether they agreed to be
 *    written to again
 *  - **`locale`** — the language they actually read the site in. This is the
 *    field a broker would otherwise have to guess, and guessing it wrong is
 *    how six Turkish investors end up receiving English.
 *
 * Promotion is deliberately a human action rather than something `/api/leads`
 * does on its own. An address given so that one floor plan could be sent is
 * not an address that belongs on a list, and only the person reading the
 * enquiry can tell the difference. It also keeps `contacts` closed to
 * unauthenticated writes, which is what stops the collection from becoming a
 * place anyone can post into.
 */

type State = "checking" | "new" | "adding" | "added" | "exists" | "failed";

export function PromoteToContact({ row }: { row: LeadRow }) {
  const { user } = useAuth();
  const [state, setState] = useState<State>("checking");

  const email = normalizeEmail(row.email ?? "");

  // Asked once per row rather than held as a list: the leads table and the
  // contact book are two subscriptions, and joining them in memory would mean
  // loading the whole book to render a pipeline.
  useEffect(() => {
    let live = true;
    if (!email) return;
    void contactExists(email)
      .then((found) => {
        if (live) setState(found ? "exists" : "new");
      })
      .catch(() => {
        // A failed check is not a failed promotion. Offer the button; a
        // genuine duplicate is caught again on the write.
        if (live) setState("new");
      });
    return () => {
      live = false;
    };
  }, [email]);

  async function promote() {
    if (!user || !email) return;
    setState("adding");
    try {
      await addContact(
        {
          email,
          name: row.contactName,
          // The one field that arrives for free and cannot be recovered later.
          locale: isLocale(row.locale) ? row.locale : null,
          source: "site_form",
          // What they asked about, so the broker opening the contact book in a
          // month still knows why this address is in it.
          note: row.project?.name ?? null,
        },
        user.uid,
      );
      setState("added");
    } catch {
      setState("failed");
    }
  }

  if (!email || state === "checking") return null;

  if (state === "added" || state === "exists") {
    return (
      <span className="inline-flex items-center gap-1 text-[0.72rem] text-petrol/45">
        <Check className="size-3" />
        {state === "added" ? ui.leadPromoted : ui.leadInContacts}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void promote()}
      disabled={state === "adding"}
      className="inline-flex items-center gap-1 text-[0.72rem] font-medium text-brand-700 hover:underline disabled:opacity-55"
    >
      <UserPlus className="size-3" />
      {state === "failed" ? ui.leadPromoteRetry : ui.leadPromote}
    </button>
  );
}
