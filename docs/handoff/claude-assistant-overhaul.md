# Brief for a new Claude Code session: make the panel assistant finish the job (2026-10-16)

Read `AGENTS.md` in full, then this file, then skim the newest notes in
`docs/handoff/` (`claude-session-2026-10-08.md` sections 5-7 for the
verification gate and gotchas; the `codex-*-report.md` files of 2026-10-15/16
for what the link readers do). The user's memory files for this project load
automatically; read them.

Reply to the user (Erekle) **only in Georgian**: short, plain, one action at
a time, then wait. He is tired of "it's ready" followed by failures. Code,
commits and `docs/handoff/` stay English. Codex is no longer used; you build,
verify and deploy.

## The problem in one line

The founders say the assistant behaves like a **checkpoint, not an
assistant**: it reads, then asks, blocks and waits, and the office has to
learn its rules. Goal: Emin or Gubi pastes a developer link or files, writes
what they want in plain words (often a long ChatGPT-style instruction), and
the assistant **finishes a publishable project in one or two turns**, asking
only what truly cannot be known, then the office checks the preview and
publishes. Edits afterwards happen in the same chat.

## What actually happened (evidence, read these)

Shared conversations are in Firestore `assistantConversations/{id}/messages`
(any admin can read; owner-read helper `artifacts/tbilisi-acres/live-access.mjs`,
example reader `artifacts/downtown/office-chats.mjs`).

- `a520ff9d…` (2026-10-15, NEXT Oriental, Emin): flatshow and a NEXT page as
  links, the assistant could not read web pages then: 0 apartments, seven
  questions. Fixed since (flatshow, any developer page, Alliance, OKTO).
- `c18dd21a…` (2026-10-16, NEXT Oriental, Emin, published): the assistant
  built 35 apartments, parking, photos and description well, then asked three
  things (developer, handover, payment terms). Emin answered in the
  **preview's free answer boxes**; those only store words, they never change
  facts, so publish stayed blocked ("developer, handover, conditions"). He
  re-attached files, asked "what questions remain?", got the same questions.
  Claude wrote the three facts by script; Emin's account published. Claude
  then added NEXT's flatshow drawings, exterior photos and ru/az/tr text by
  script (`artifacts/downtown/or-apply.mjs`) because the assistant had left
  plans without pictures, an interior as the main photo, and three
  languages empty ("ask for missing translations rather than fabricate").
- Earlier the same week Emin hit, in order: Drive sheet export refusal shown
  as "change sharing", a frozen send button while a link was unresolved, an
  unclear spend-limit error, no "what next" after a ready proposal. All fixed.
  Every failure was at a place the tests never exercised with real founder
  material. That is the lesson.

## The work, in priority order

1. **One place to answer: the chat.** Remove the preview's free answer boxes
   (or make them post the answer as a chat message that runs the turn). An
   answer in chat must immediately update the proposal facts in that turn.
   The preview shows open questions read-only with "უპასუხეთ ჩატში".
   AGENTS.md records the free-answer decision of 2026-10-08; replace it and
   say why.
2. **Finish instead of asking.** Rewrite the assistant's operating rules so
   it completes a publishable proposal from what it has:
   - Facts present in the sources are used without asking (developer name
     from the catalogue or page, handover from the page/price list, the
     office rule "turnkey date" stays; an explicit office answer wins).
   - Optional facts it cannot find are left out with one line, never a
     blocking question. Decide with the user which publication facts are
     truly required. Today developer, handover and Georgian payment terms
     (`highlight`) block publication; propose making payment terms optional
     (prose stays prose, AGENTS copy rule 5) and say what the page shows when
     it is empty.
   - Translations are the assistant's job: always fill all five locales of
     every text it writes, translating the office's or developer's text.
     That is not fabrication. Keep "never invent facts".
   - Long office instructions are obeyed as instructions (which sources to
     use, "only green/available", "show me before publishing"), never
     treated as a request to interview them.
   - At most three questions, only blockers, each answered once.
3. **Pictures without manual work where the developer provides them.**
   - Flatshow placements carry a drawing per apartment (`main_filter_img`,
     showfiles.net). NEXT's own catalogue maps each drawing to its apartment;
     Claude used that mapping for Cinema City and Oriental and both were
     correct (room areas sum to the apartment area). Propose to the user a
     rule that a developer catalogue's explicit apartment-to-drawing mapping
     counts as the apartment's own plan (today AGENTS.md requires a printed
     label plus office confirmation per drawing). This is a recorded
     decision; ask the user before changing it, then attach and use them.
   - Developer pages: offer the page's large images as attachable pictures
     (exterior first for the main photo), not just text.
4. **The preview reads like the public page** and states plainly what is
   missing, in Georgian, with what to type in the chat.
5. **Remove every remaining dead end you can find** by walking the founders'
   real paths (below). A stuck chat must never happen: every refusal says
   what to do next.

## How to prove it (the gate, before telling the user it works)

Mocks are not enough here; they hid every founder failure. For each of the
agency's four developers, run the real path as a founder would, with the
real public material, in a **test conversation on Erekle's account**,
publishing as **VIP only** (not public), then deleting the test project and
conversation. Paid calls need the user's explicit yes and a stated budget
(about $1-4 per run; the Anthropic account has a $40 monthly limit and
limited credit, check with the user first).

- NEXT: `https://flatshow.property/Tbilisi_Oriental` + `https://next-property.com/next-oriental`,
  plain words like Emin's (`c18dd21a…` first message is a real example).
- Alliance: an `alliance.ge/ge/projects/<project>/apartments` link.
- OKTO: `oktogroup.ge/en/project/17/plan` (no public prices: the assistant
  must say so once and continue with prices on request or a price file).
- Silk Towers: a PDF price list or brochure (ask the user for one).
- Plus one edit: statuses of an existing project from a flatshow link.

Each run must reach "ready to publish" without the office writing a second
instruction, except answers to at most three real blockers. Record cost,
number of questions, and anything that needed a human in a report
`docs/handoff/assistant-overhaul-report.md`.

Also keep the usual gate: `npm run build`, `npm run lint`, `npm test`; the
free tool-schema check after any prompt/tool change
(`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./tests/loader/register.mjs artifacts/qa/check-tool-schemas.mjs`);
rules `:test` and publish if rules change. **Commit and push before every
deploy** (Vercel builds from git; deploying from the working tree once left
production ahead of git). Never write live projects without the user's yes;
back up before you write.

## Facts you need

- Panel: `/admin/assistant`; owner of a conversation is the only one who can
  continue or publish it; others read it.
- Office account `info@adressrealty.com` (Emin), Erekle `ebazanovi@gmail.com`.
- Anthropic billing: adressrealty@gmail.com; limit errors now show a plain
  Georgian line (`lib/assistant/provider-errors.ts`).
- Videos stay Erekle's step; the assistant says so in one line.
- Tbilisi Boulevard prices are hidden by the `pricesHidden` switch until
  year end; do not treat that as a defect.
- Vercel runtime logs via CLI were unreliable on 2026-10-15/16; read the
  conversation transcripts and drafts instead.
