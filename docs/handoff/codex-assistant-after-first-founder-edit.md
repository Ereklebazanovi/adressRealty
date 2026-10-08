# Codex brief: assistant fixes after the first founder edit (2026-10-08)

Read `AGENTS.md` in full first, then this file. Reply to the user in Georgian;
code, commits and files in `docs/handoff/` stay English.

## What happened

On 2026-10-08 Emin (a founder, not technical, on a laptop with the office
account `MoGbb…`) corrected Cinema City through `/admin/assistant` from a Word
list of NEXT's new figures. The result is correct and live (30 apartments,
terms, dates, amenities; verified by Claude). But he got stuck three times and
said so: "it can't change many things, pictures are missing, it says it can't
find this and that". The causes, in the order to fix them:

1. **Nobody could see his conversation.** Chat history lives only in the
   browser that wrote it (IndexedDB, `lib/assistant-client.ts`), and drafts,
   files, cuts and usage are owner-scoped by uid. Erekle's account does not
   even list Emin's conversation; Claude had to read the draft document with
   owner credentials to learn what happened.
2. **An open question blocked confirmation, and answering it cost money.**
   The assistant asked whether to replace drawings whose printed areas are
   old (`drawing-area-labels`). `draftToPublishable` / `assistantReview` turn
   every unanswered question into a blocker, and the only way to answer is a
   paid chat turn. Emin did not understand why "confirm" refused.
3. **Developer links other than Google are refused.** Emin answered with ten
   NEXT drawing links like `https://showfiles.net/1VHuay3U.jpg` (NEXT's
   catalogue host: plain public JPEG, 1920x1540, ~500 KB). The adapter only
   opens Google Drive/Sheets, so the assistant said it could not open them.
   He pasted all ten in one message, each next to its apartment number
   ("№406: https://showfiles.net/…").

Also seen: the notice "სურათების შემოწმება ხარჯის ან წაკითხვების ზღვარში ვერ
ეტევა. სურათები შეუმოწმებელია." was shown three times in a row in one turn.

## The work: four parts, delivered and reported one at a time

Finish, verify and report each part before starting the next. A stuck part
must not hold the others.

### Part 1: shared office conversations (read-only for non-owners)

- Every office account sees every assistant conversation: the list (who
  started it, project, last activity, spending) and its full message history,
  including the assistant's replies and the names of attached files.
- The owner continues their own conversation as today. Another broker sees it
  read-only (no composer, no confirm, no paid action): originals stay on the
  device that added them, so nobody else could continue it correctly anyway.
  Say that on screen in one plain Georgian line.
- The transcript must reach Firestore as it is written, from the owner's
  browser, so a stuck conversation is visible while it is stuck. Text only:
  no file bytes, no model-bound file text, no prepared parts. Keep the
  existing IndexedDB copy for the owner.
- Mind Firestore's 1 MiB document limit: long conversations must not fail
  silently (e.g. a messages subcollection or chunking; your design).
- New collection and fields need rules: closed key lists like the existing
  assistant rules, any admin may read, only the owner may create/update,
  sizes bounded. Add `:test` cases to `artifacts/qa/rules-test.mjs` and
  publish (`firebase deploy --only firestore:rules,firestore:indexes
  --account ebazanovi@gmail.com`); confirm the live ruleset equals the file.
- Existing conversations from before this change have no server transcript;
  show them in the list with a plain line that their messages were on the
  device that wrote them.
- This reverses a recorded user decision of 2026-10-06 ("Chat history and
  originals stay in this browser's IndexedDB; another device sees the
  proposal, not the conversation"). The user asked for it on 2026-10-08.
  Update that paragraph of `AGENTS.md` accordingly.

### Part 2: the office answers questions for free, in the preview

- Unanswered assistant questions appear in the preview with an answer box
  (short text) and, where the question offers obvious choices, buttons. An
  answer is a free owner write to the draft (`answerQuestion` already exists
  in `lib/project-draft.ts`); no model call.
- The next paid turn must see the answer (it already reads the draft; check).
- Questions about drawings or pictures must not block confirming the facts
  and apartments. Old pictures stay in place and the preview says so in one
  plain line. Other unanswered questions still block, with the reason shown
  in plain Georgian next to the confirm button (today a dialog lists English
  internal strings such as "Office question: …" for some paths; check
  `assistantReview` and `draftToPublishable` and keep office copy Georgian).
- (An earlier line here mapped "not available" to `sold`. Superseded the
  same evening: it is a status of its own. See Part 4.)
- Show the picture-check notice once per turn, not once per attempt.

### Part 3: developer file links beside Google

- Extend the stage 2b adapter so a direct HTTPS link to a picture or PDF on
  an allowed developer host becomes an ordinary browser attachment, like a
  Drive file. Start the allowlist with `showfiles.net`; make it one list in
  one place so another developer host is a one-line change.
- Same protections as `lib/assistant/google-links.ts`: fixed hosts, HTTPS
  only, manual redirects re-checked against the allowlist, private and
  reserved addresses refused (DNS pinning stays omitted, as the user
  approved), no credentials, MIME and signature checks, per-file and per-link
  caps, streaming, signed owner tickets. Images and PDFs only.
- Several links in one message must open as **one** picker listing all
  their files, preselected, not one picker per link.
- Keep the office's mapping. Today consumed Google links are removed from the
  model-bound text. For these links, replace each URL in the text with the
  attached file's name instead, so "№406: https://showfiles.net/1VHuay3U.jpg"
  reaches the model as "№406: <that file's name>". Do the same for Google
  links if it is safe and small; say what you chose.
- The real checks use Emin's ten links (in the draft's `unlisted-areas`
  answer; ask Claude or the user if you need the list). Do not publish or
  apply anything with them.

### Part 4: a fourth apartment status, "unavailable" (added 2026-10-08 evening)

Emin: NEXT's "NOT AVAILABLE" apartments are not sold; the developer has
simply not released them for sale yet. Showing them as sold misleads a buyer.
Seven Cinema City apartments (406, 801, 807, 809, 810, 812, 813) are stored as
`sold` today only because no other status existed; Emin will switch them
himself in the panel once this exists.

- Add `unavailable` beside `available` / `reserved` / `sold` everywhere a
  status is read, written, validated or shown: types, parse functions, the
  public availability board (label, colour from existing role tokens, legend,
  filters, counts), project cards and headline figures, the panel's board
  editor, the Excel template/reader and review (developer words such as
  "not available", "NOT AVAILABLE", "ხელმისაწვდომი არ არის", "მიუწვდომელი",
  "недоступно" map to it), the assistant's tool schemas and prompt (record
  those words as `unavailable`, without asking), selections and VIP paths if
  they read statuses, and `firestore.rules` if a rule lists statuses
  (publish, as in Part 1).
- Five languages, office copy Georgian: ka "მიუწვდომელი"; the other four in
  the dictionary's existing tone (en "Not available").
- Like reserved and sold, an unavailable apartment never sets the "from"
  price or area (`lib/project-board.ts`, `headlineOf`) and is not counted as
  sold. Grep every `"sold"` and `"reserved"` comparison; a missed one is the
  likely bug.
- Old documents read unchanged. Do not change any live board yourself.

## Rules for this job

- **No paid model calls.** The Anthropic balance is about $3 and belongs to
  the founders' next work. Free `count_tokens` checks are allowed; tell the
  user before anything else that could cost money.
- No writes to live projects, boards or drafts other than your own test data
  under your own uid, and remove it afterwards.
- Do not touch public site files except where a part requires it.
- Gates before reporting each part: `npm run build`, `npm run lint`,
  `npm test` (one timing test sometimes fails under load; rerun once), the
  free tool-schema check if tools or the system prompt changed
  (`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import
  ./tests/loader/register.mjs artifacts/qa/check-tool-schemas.mjs`), rules
  compile + `:test` for Part 1, screenshots at 390 and 1440 px of every new
  screen, no horizontal overflow.
- Commit each part separately. Do not push; Claude reviews and deploys.
- Report per part in `docs/handoff/codex-assistant-after-first-founder-edit-report.md`:
  what changed, files, real check outputs, screenshots, anything left open.
