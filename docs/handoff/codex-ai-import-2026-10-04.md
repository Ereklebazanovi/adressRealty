# AI import: any developer's package becomes a proposal the office reviews

Written 2026-10-04 by Claude for Codex. Read `AGENTS.md` in full first, the
Next.js guide in `node_modules/next/dist/docs/` for anything in `app/`, and
the Anthropic TypeScript SDK docs for anything that calls Claude. Use the
official SDK (`@anthropic-ai/sdk`), not raw `fetch`.

## Why

Developers send the office whatever they have: workbooks with several
sheets and different columns on each, PDFs that are scans, price lists
photographed on a phone, folders of floor plans named by area or by
apartment number, brochures, films. Turning the first one (Tbilisi
Boulevard) into a project took half a day of scripts and a full re-check of
every drawing by eye. The next one (Tbilisi Akrebi) is larger and mostly
PDF. The founders want to add projects "of any complexity and structure"
themselves, and update them when the developer sends a new file.

So: the office drops the developer's whole package into the panel; Claude
Opus 5.5 reads it and proposes; the office reviews in the screens that
already exist and confirms. **Nothing reaches the site without a person's
confirmation.** It must be general: do not tune it to one developer.

The client's Anthropic account exists. `ANTHROPIC_API_KEY` is set in Vercel
(Sensitive, Production and Preview) and in `.env.local`. The account holds
$20 of prepaid credit with auto-reload off: when it runs out, calls fail.
That money is the client's; spend it as if it were yours.

## What already exists (build on it, do not duplicate it)

- `lib/availability-import.ts` is the reader/review boundary, written for
  exactly this: "a future PDF/AI reader enters the same review". A reader
  produces a `ProposedBoard` (`units`, `issues`, `warnings`, `sources`);
  `reviewBoard` / `completeBoard` / `validateProposedBoard` do the diff and
  the all-or-nothing check; `openQuestions` asks what a person must decide
  (two prices, which column is bedrooms) once across sheets;
  `groupIssues` keeps hundreds of errors readable.
- `components/admin/availability-import.tsx` is the review screen.
- The guided new-project path (`lib/project-onboarding.ts`, its editor
  steps, `lib/firebase/project-publish.ts`) creates the project and its
  board in one transaction, from a local draft.
- `ProjectDoc.layoutImages` and `lib/layout-images.ts`: drawings tied to an
  area, a block and apartment numbers. Read the content-model bullet in
  `AGENTS.md` about it before touching drawings.
- `lib/image-shrink.ts` shrinks images in the browser; `lib/xlsx-read.ts`
  reads workbooks in the browser; Cloudinary uploads go through the
  existing uploader.
- `lib/firebase/verify-admin.ts` (`verifyAdmin`) is how a Route Handler
  knows a signed-in broker is calling.

## What to build

1. **Drop a package.** In the panel, on a new project (the guided path) and
   on an existing one (an update), the office drops many files at once: any
   mix of xlsx/xls/csv, PDF, images. Show what was received in plain
   Georgian.
2. **Prepare in the browser.** Workbooks become text tables (every sheet,
   hidden ones marked). PDFs are split into parts small enough for a
   Route Handler request; images are shrunk. Vercel caps a function request
   body at 4.5 MB; check that and the function duration limit for this
   Next/Vercel version in the docs and design around them (several short
   requests, streaming), not one long request. No new storage service:
   the user does not want one (no Vercel Blob, no Firebase Storage).
3. **Estimate before spending.** Before any paid call, count tokens with the
   SDK's token-counting call (free) and show the office the estimated cost
   in dollars, with "continue / cancel". Refuse a run above a cap (start at
   $3, a constant the office cannot raise by accident). After the run, show
   what it actually cost from `usage`.
4. **Read, then reconcile.** Per file (or part), Opus 5.5 extracts what that
   file says, with its source (file name, page or sheet and row). A final
   call reconciles everything into one proposal: the apartment board,
   project facts, drawing-to-apartment links, open questions, and what is
   missing. Structured output (a JSON schema) for every call, validated on
   the server by the same parsers the site reads with (`parseAvailability`
   rows, `parseProjectDoc` fields, `parseLayoutImages`); whatever fails is
   dropped into `issues`, never saved.
5. **Into the existing review.**
   - The board goes through `reviewBoard`: new, changed, missing (keep or
     mark sold, never silently deleted), errors grouped.
   - Questions the model could not decide go into the existing questions
     block (which of two prices the site shows, what a blank status means,
     which file wins when two disagree), offered as choices, asked once.
   - Project facts (name, developer, location, district, handover, floors,
     amenities, a Georgian "about" draft) prefill the guided path's draft,
     each marked as proposed; handover, location and amenities still need
     the office's confirmation, as today.
   - Drawings: the office keeps the drawings it wants (uploaded through the
     existing uploader, flattened on white). An apartment number is written
     into a drawing **only when the number is printed on that drawing**, and
     the review shows the drawing next to the apartments it would cover. An
     area-only match stays area-only. (Why: on Tbilisi Boulevard the
     developer's drawings printed numbers that the price list did not share,
     and a general render labelled B109 was showing on another apartment.
     See `AGENTS.md`.)
   - "Missing" is a list the office can forward to the developer (for
     example: no drawings for one block; numbers on drawings disagree with
     the price list).
6. **Updates.** On an existing project the same drop compares against the
   live board: price changes, sold, new apartments. A plain workbook in our
   own template should not need Claude at all; skip the paid call when the
   existing reader handles the file without questions.

## How Claude is called

- Model `claude-opus-5-5`. Thinking is always on for this model (do not
  send `{type:"disabled"}`); set `output_config.effort` explicitly (`high`
  for reconcile; measure whether `medium` holds for per-file extraction).
  No assistant prefill, no forced `tool_choice` (both are 400 on this
  model): use structured outputs (`output_config.format`). Handle
  `stop_reason: "refusal"` and `"max_tokens"`; stream long calls. Check the
  SDK docs for the exact field names; do not guess them.
- One stable system prompt: our vocabulary (statuses, block naming, views,
  plan names in Georgian), the copy rules in `AGENTS.md` (apartment never
  lot; no em dashes in any text it writes for visitors), and the rules
  above: never invent a figure; every value carries its source; ambiguous
  means a question, not a guess; missing means listed as missing. Cache it
  (prompt caching), so repeated calls in one run pay for it once.
- The key lives only on the server: never `NEXT_PUBLIC_`, never logged,
  never sent to the browser. The Route Handler refuses anyone who is not a
  signed-in broker (`verifyAdmin`), caps request size, and rate-limits per
  broker.
- No developer files are stored by us beyond the request, except drawings
  the office chooses to keep.

## Spending while you build

- `npm test` never calls the API: mock `fetch`/the SDK client with recorded
  responses (see "Verifying" in `AGENTS.md`).
- Live calls while building: keep the total under **$5**, and say in your
  report how much you spent (the usage numbers, not a guess).

## Proving it is general

- **Known answer: Tbilisi Boulevard.** Workbook at
  `C:/Users/admin/Desktop/Tbilisi Boulevard Price.xlsx` (six sheets,
  different columns per sheet, "Balcony" twice where the second means
  bedrooms, two prices per apartment). Drawings and PDFs are in the public
  Drive folder `1JO_IHbAstFqJZ2AHHRR8oS7cXD6GHHu6` (list with
  `https://drive.google.com/embeddedfolderview?id=...`, download with
  `https://drive.usercontent.google.com/download?id=<id>&export=download&confirm=t`).
  The live board (`availability/tbilisi-boulevard`, anonymous read) has
  317 apartments; the AI path must arrive at the same apartments and
  prices, with the price question asked, not guessed. The tools in
  `C:/Users/admin/Documents/adress-realty-backups/tbilisi-boulevard-tools/`
  (`verify.mjs`) compare against the live board.
- **Made-up messy packages** for tests: a scanned PDF price list, a phone
  photo of a price table, Russian or Turkish headers, a brochure PDF with
  no prices, two files that disagree. Commit only anonymised fixtures; no
  client data in the repo.
- Tbilisi Akrebi is **not** given to you. It is the office's first real use
  of the finished system.

## The panel's words

Plain Georgian, no developer words (`AGENTS.md`: the panel is for the
office). Say what the AI did, what it could not decide, what is missing and
what it cost. Never "tokens", "API", "model", "JSON".

## Done means

- `npm run build`, `npm run lint`, `npm test` clean; tests cover the schema
  validation, the cost cap, the never-save-without-review path, the
  drawing-number rule and the update diff.
- The Tbilisi Boulevard acceptance passes; report its cost and what the
  review screen asked.
- `AGENTS.md` updated: the AI reader, where the key lives, the cost cap,
  and that proposals are never saved without review.
- Commit and push. Report what you built, what you spent, what you checked
  in a real browser, and what you could not verify. You cannot sign in to
  the panel; say so and give the user exact steps to try it.
