# Next phase: the office adds real projects without a developer

Written 2026-09-29 by Claude for Codex, after the first real project
(Tbilisi Boulevard) went live. Read `docs/handoff/codex-2026-09-29.md` and
`AGENTS.md` first; this file is the brief for the next piece of work. It
says what the problem is and what "done" means. How to build it is yours to
decide - propose, build, and explain your choices.

## The problem, in one story

The founders (Gubi, Emin) are not technical. They receive project material
from developers in whatever shape the developer happens to use. The first
real delivery was:

- a Google Drive with ~90 files: floor plans named only by area
  ("42 კვ.მ.png"), renders up to 16 MB, two videos, a "PDF" that was really
  an image, an empty presentation folder;
- a price workbook with six sheets (one per block/building), a different
  column order on each sheet, one column mislabelled ("Balcony" twice, the
  second meaning bedrooms), two prices per apartment (20% down payment /
  full payment), status written as "RESERV" on some rows, meaning carried by
  cell colours (yellow = special price, red/orange/blue = reserved, grey =
  unknown), and sold apartments simply deleted from the file;
- nothing about location, handover dates or amenities: those came from the
  web.

Turning that into a published project took Claude half a day of scripts. The
panel could not have done it, and the founders certainly could not. That
is the gap. **The site is handed over only when the office can add the
second real project alone, from the developer's raw material, in about an
hour, without guessing and without breaking anything.**

Today the office would get stuck at four points:

1. The panel accepts only our own availability template (one sheet, our
   headers, our vocabulary). A developer's workbook is refused.
2. Floor-plan types ("Studio from $40,960, from 26 m²") are typed by hand,
   and their "from" figures must be worked out by hand from hundreds of
   rows.
3. When an apartment sells, the card's "from" price does not follow; it
   stays stale until someone edits the plan types.
4. Nothing guides them through a new project: the editor is a long form with
   many sections and no sense of order.

## What to build (the ideas; the design is yours)

### A. The board is the truth, the plan types follow it

When a project has an availability board, the plan types and every "from"
figure (card, project page, plan list) are derived from it: grouped by the
board's layout/plan value, from-price and from-area over the apartments
still for sale (decide and document whether reserved ones count). The
broker only adds a picture and, if they want, a nicer name per type. A sale
or a price change on the board updates the card by itself. Projects without
a board keep working as today.

### B. Accept the developer's workbook as it comes

One general importer, not one per developer (the user decided this; per-
developer syncs make him the office's permanent IT support):

- all sheets of a workbook; columns found by header meaning in ka/en/ru/
  az/tr, with a block and a building column joined when both exist;
- when a column cannot be identified, ask on screen ("which column is the
  price?") with the file's own headers as choices, rather than failing;
  remember nothing between files unless you have a good reason;
- tolerate the vocabulary developers actually use ("RESERV", "reserved",
  view text outside our six views - keep what maps, drop the rest), and
  when two prices exist, let the broker choose which one the site shows;
- before saving, one review screen: how many apartments, per block; what is
  new, what disappeared (offer "mark as sold", never delete silently), what
  changed price or status; and the rows it could not read, with the reason.
  Real errors still block the save (all-or-nothing), but the screen says
  exactly what to fix.
- Our own template keeps working unchanged. Direct single-apartment editing
  (already built, `components/admin/availability-direct-edit.tsx`) stays the
  everyday tool; the importer is for new projects and bulk price lists.

Cell colours cannot be read reliably from every file and mean different
things per developer. Do not guess them. If you surface them at all, show
them in the review as "this row is coloured, check its status".

### C. A guided path for a new project

Replace "open a long form" with an order the office can follow: prices file
-> review -> the project page is mostly generated (plan types, from-prices,
counts) -> photos (the editor already shrinks large files and takes many at
once) -> texts (with the existing translate button) -> check what is
missing -> publish. It can reuse the existing editor; the point is that a
first-timer always knows the next step and why the project is not yet
public.

### D. Room for AI, decision pending

The user is considering an AI step that reads whatever a developer sends
(Excel, PDF price lists, even photos of a price list) and proposes the
board for the office to confirm. **It is a paid service: do not add it
without the user's explicit go.** Build A-C so that "something that turns a
file into proposed rows" is a clear step with a review after it; an AI
reader could then be one more input to the same review, not a new flow. If
you think the importer cannot be made good enough without AI, say so with
evidence.

## Principles

- **Wrong is worse than missing.** "Available" on a sold apartment, or a
  price with a zero too many, costs the office a phone call and trust. Every
  bulk change goes through a review; every save is validated by the same
  parser the site reads with.
- **Test against the live data shape, not only your fixtures.** The first
  direct editor passed its tests and failed on the real board: Firestore
  returns stored maps in its own key order, and `JSON.stringify`
  comparisons called every save a conflict (fixed in `44c04c5` with
  `sameUnit`). Read the real `availability/tbilisi-boulevard` document
  (public, anonymous REST or web SDK) and run your logic against it before
  calling anything done. Never write live data without the user's go.
- **Use the real workbook as the acceptance test.** The developer's file is
  on this machine at `C:/Users/admin/Desktop/Tbilisi Boulevard Price.xlsx`;
  the half-day conversion that should become one upload is documented in
  the handoff (section 7) with its tools in
  `C:/Users/admin/Documents/adress-realty-backups/tbilisi-boulevard-tools/`.
  Your importer should turn that file into the same 317 apartments that are
  live now (the tools' `verify.mjs` compares against the live board). Do not
  commit client data: make an anonymised fixture with the same shape for
  the repo's tests.
- **Plain Georgian, no developer words** in the panel. The office never sees
  "repo", "cache", "Firestore", "JSON", "slug".
- **Phone and laptop.** The founders use both. You cannot sign in to the
  panel from this environment; say so, and give the user exact steps to
  check it on a phone.
- **One general feature beats a custom one.** Judge every choice by whether
  it leaves the office independent of the user.
- The usual gate (build, lint, tests), commit, push; update `AGENTS.md`
  where a decision changes, and this file's status.

## Done means

### Implementation status (2026-09-29)

- A implemented: public, privileged and office portfolio reads derive plan
  figures from the board, available units only, preserving ids and pictures.
  Read-only acceptance against the live 317-row document exercised every
  direct edit with stored key ordering; selling the cheapest locally moved
  the headline from $40,960 to $49,600. No live writes.
- The four disputed source layouts remain unchanged: raw board minima for
  one bedroom are 40.8 m² / $73,407 and two bedrooms 45.9 m² / $81,629.
  These differ from the original curated summaries; office review is needed.
- B implemented: workbook sheet selection, explicit column mapping, ambiguous
  price and blank-status choices, per-block review, row errors, colour/layout
  warnings, and keep-or-mark-sold decisions for omissions. The same importer
  read the real Desktop workbook into 317 apartments with zero differences
  against the live document on every field. Required choices: DB's second
  Balcony column means bedrooms; choose the 20%-down-payment total-price
  column on DB/DA; blank statuses mean available. Hidden sheets stay excluded.
- C implemented: six guided steps, private local draft recovery and atomic
  project-plus-board publication with the broker's account. Missing handover
  is not silently replaced with a future date. Photos, layout names and
  translations reuse the existing editor. Existing board edits update the
  editor's plan summaries immediately.
- The real workbook also passed the full local preparation path: 317 rows,
  four generated plans, correct headline, draft round-trip and publication
  validation using the existing project's content as a local copy. No writes.
- Browser and founder phone acceptance remain pending. The
  browser tool reports no available browser in this environment; no signed-in
  panel writes or live-data changes have been performed.
- Detailed evidence, limitations and phone steps:
  `docs/handoff/office-self-sufficiency-verification.md`. The implementation
  is not evidence that a founder has completed it in an hour; that observation
  is still needed. No paid service or new database collection was added.

### Acceptance criteria

1. On a copy of the flow (or a new test project the user approves, then
   deletes), the Tbilisi Boulevard workbook goes from upload to a correct
   project page with no script and no manual arithmetic: 317 apartments,
   plan types with correct from-figures, reserved ones reserved.
2. Marking an apartment sold in the direct editor updates the card's "from"
   price on the live site.
3. A workbook with an unrecognised column is not refused outright; the
   office is asked which column it is.
4. The user, on his phone, can follow the guided path without asking what
   comes next.
5. You report what you verified on real data and what you could not.
