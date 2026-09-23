"use client";

import { useEffect, useState } from "react";
import { UserPlus } from "lucide-react";
import {
  addContact,
  contactExists,
} from "@/lib/firebase/contacts-admin";
import type { LeadRow } from "@/lib/firebase/leads-admin";
import {
  hasIdentity,
  isEmailish,
  isPhoneish,
  normalizeEmail,
  normalizePhone,
} from "@/lib/contacts";
import { isLocale } from "@/lib/i18n";
import { ui } from "./copy";
import { useAuth } from "./auth-provider";
import { Badge, buttonClass } from "./ui";

/**
 * Turning one lead into a contact.
 *
 * A form lead already carries everything the contact book needs and cannot
 * otherwise obtain:
 *
 *  - **the number**, which every form lead has because the site requires it,
 *    and which is now an identity in its own right. This is what makes the
 *    button worth having on every row rather than on the minority that
 *    volunteered an address.
 *  - the address, given voluntarily, where there is one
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

  const rawEmail = normalizeEmail(row.email ?? "");
  const email = isEmailish(rawEmail) ? rawEmail : null;

  /*
   * The number the visitor typed, normalised for `wa.me`.
   *
   * This is what changed the button from something a minority of leads
   * offered to something every form lead offers: the phone is required on
   * both site forms and the address is not, so before the contact book
   * accepted a number, the majority of enquiries could be worked once and
   * then never written to again.
   *
   * Dropped rather than guessed at when it is not in international form. A
   * local "0994…" would build a `wa.me` link to whoever holds that number in
   * Georgia, which is a wrong conversation rather than a missing one - and
   * the broker can still add the contact by hand.
   */
  const phone = isPhoneish(row.phone ?? "")
    ? normalizePhone(row.phone ?? "")
    : null;

  const identity = { email, phone };
  const reachable = hasIdentity(identity);

  // Asked once per row rather than held as a list: the leads table and the
  // contact book are two subscriptions, and joining them in memory would mean
  // loading the whole book to render a pipeline.
  useEffect(() => {
    let live = true;
    if (!email && !phone) return;
    void contactExists({ email, phone })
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
  }, [email, phone]);

  async function promote() {
    if (!user || !reachable) return;
    setState("adding");
    try {
      await addContact(
        {
          email,
          phone,
          name: row.contactName,
          // The one field that arrives for free and cannot be recovered later.
          locale: isLocale(row.locale) ? row.locale : null,
          source: "site_form",
          leadId: row.id,
          consent: row.consent,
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

  if (!reachable || state === "checking") return null;

  if (state === "added" || state === "exists") {
    /*
     * A badge, not a text line.
     *
     * This used to be plain text with a checkmark — which, sitting under a
     * row of brand-coloured links (tel, WhatsApp, mailto), read as one more
     * fact rather than as a settled state. `Badge` is the panel's own
     * vocabulary for "this is a status," already used two lines up for
     * "თანხმობით" — matching it says "done" at the same glance a broker reads
     * consent, instead of asking them to parse another sentence.
     */
    return (
      <Badge tone="positive" dot>
        {state === "added" ? ui.leadPromoted : ui.leadInContacts}
      </Badge>
    );
  }

  return (
    /*
     * A bordered pill, `buttonClass`'s own secondary — not a text link.
     *
     * The row already carries three brand-coloured links (call, WhatsApp,
     * email); a fourth one styled the same way reads as a fourth way to
     * contact the person, when it is a different kind of thing entirely: a
     * write to the database. Giving it an actual button outline is what lets
     * the eye sort "read/dial this" from "click this to file the lead away."
     */
    <button
      type="button"
      onClick={() => void promote()}
      disabled={state === "adding"}
      className={buttonClass("secondary", "sm", "self-start")}
    >
      <UserPlus className="size-3.5" />
      {state === "failed" ? ui.leadPromoteRetry : ui.leadPromote}
    </button>
  );
}
