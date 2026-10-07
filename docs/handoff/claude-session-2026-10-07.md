# Handoff to the next Claude Code session (2026-10-07)

Read this whole file, then `AGENTS.md` in full, before doing anything. The
previous handoff (`claude-session-2026-10-05.md`) is history; this one
supersedes it.

## 0. Language: read this first

**Reply to the user ONLY in Georgian.** Every reply, every sentence. Only
code, commit messages, briefs in `docs/handoff/` and prompts meant to be
pasted into Codex are English, each introduced in Georgian. Earlier sessions
slipped into English after reading English tool output; the user had to ask
many times. Check the language of every reply.

## 1. People and how to work with them

- **The user, Erekle**, a web developer, built the site alone. He relays two
  founders of the agency, **Gubi (also called Kurban) and Emin**, equal weight,
  not technical. Use they/them for everyone.
- He is often tired after long sessions. Be short, concrete, calm. **One
  action at a time**, then wait for his screenshot or report. Admin work is
  laptop work.
- His goal now: **adding and editing projects must stop being his job.** The
  founders should do it themselves by talking to an AI assistant in the admin
  panel, "like claude.ai". He does not want to relay questions between the
  assistant and the founders, and he does not want a complicated screen.
- Contract 2,100 GEL, nothing paid yet; he chose to fit this work in as
  goodwill. Do not nag about money.
- He sometimes relays Gemini's advice: check it against code and facts.
- Workflow: **Codex builds** from a brief written in `docs/handoff/`; **Claude
  reviews** (diff, `npm test`, `npm run lint`, `npm run build`, real-API and
  real-rules checks, the live site) and reports in Georgian. Prompts for Codex
  go in an English code block. Codex commits but does not push; Claude pushes
  after review (Vercel deploys `main` automatically, about one minute).

## 2. The live site (https://adressrealty.com)

Three public projects:
- **Tbilisi Boulevard**: 317 apartments, parking, film + loop, per-apartment drawings.
- **Tbilisi Acres** (phase 2, buildings 2-4): 129 apartments (45/46/38),
  photos and plan pictures cut from the phase 2 presentation, the developer's
  film and a loop cut from it (`public/projects/tbilisi-acres/`).
- **Cinema City** (developer NEXT, David Aghmashenebeli Avenue, Tbilisi):
  published 2026-10-06 **through the assistant** (the first real test). 30
  apartments on floors 4 and 8 (16 available, 4 reserved, 10 sold), all
  checked against the price list PDF. Handover 2030 Q2. Missing until the
  edit below finishes: plan-type pictures, per-apartment drawings, market rate
  ($4,819, the lowest $/m² of available apartments). No video yet.

Other facts:
- Lead alert emails go to `adressrealty@gmail.com` and the user's Gmail
  (`LEAD_ALERT_EMAIL`, Vercel). `info@adressrealty.com` has no mailbox (no MX).
- Firebase is on the free Spark plan and well inside it (peak ~4k reads/day of
  50k). Do not move to Blaze; if ever needed, the client's card, not the user's.
- Cloudinary free plan: ~0.84 of 25 monthly credits used; 100 MB max per video.
- Anthropic API: account adressrealty@gmail.com, user's card, ~$10 monthly
  limit, about $10 of credit left after the tests. `ANTHROPIC_API_KEY` is in
  Vercel and `.env.local`. Never print keys or tokens.

## 3. The panel assistant (`/admin/assistant`, menu "AI ასისტენტი")

Why: the first AI import (a six-step wizard with quotes and per-page costs,
still at the unlinked `/admin/ai-import`) confused the office; the user called
it "a hell". It was rebuilt bottom-up, each stage proven before the next.
Briefs and reports are in `docs/handoff/codex-ai-chat-stage-*`.

- **Stage 1**: `projectDrafts` (owner-only proposals, new or edit) and
  validated tools in `lib/project-draft*.ts`. Copy rules, VIP photo access,
  drawing-number evidence and broker confirmation are enforced in the tools.
  No publish or delete tool.
- **Stage 2**: the brain (`lib/assistant/`, `claude-opus-5-5`, adaptive
  thinking, medium effort, streaming, no retries), Files API staging of PDF
  pages/images, $4 per-conversation ceiling, 25 calls, 30/hour, history in the
  browser's IndexedDB.
- **Stage 2c**: the claude.ai-like screen: conversation list with delete,
  chat, preview on the right only when there is something, one confirm button.
- **Stage 2d A/C**: parking and plan badges in tools, automatic market rate,
  no duplicate main photo, a "what it is doing" list instead of "thinking...",
  `OFFICE_RULES` (total area with balcony; grey/not available on sale floors =
  sold; turnkey handover date; general payment prose when figures disagree;
  street when district unknown), deduplicated questions, sitemap refreshes on
  request.
- **Stage 2d B**: `cut_page_picture`: the model names a box on a PDF page; the
  **browser** cuts it (4% padding) and uploads only that JPEG to Cloudinary.
  Manifests in `assistantCuts/{uid}/conversations/{id}`. Numbered drawings
  need the office's confirmation.
- Not built yet: **stage 2b links** (Google Drive / Google Sheets / web pages;
  the founders mostly send links), **video** (see section 6).

## 4. What broke on the first live runs, and the lesson

Codex's tests mock Anthropic and Firestore, and the mocks were more lenient
than the real services. Five live failures came from that, each fixed by
Claude and pushed:
1. `count_tokens` rejects Files API sources: counting now replaces files with
   a placeholder and a per-part estimate.
2. The placeholder broke thinking-block binding: counting with files uses the
   beta `drop_block` binding (`thinking-binding-controls-2026-08-01`).
3. The cut tool had `anyOf` at the top of its input schema (API refuses).
4. The cut store rewrote a draft's old `updatedAt`; the rule demands the
   request time. The REST mock now enforces it.
5. The cut manifest hashed the draft with key-order-dependent JSON; Firestore
   reorders fields. Hash is now key-sorted; the mock reorders fields.

**So, before asking the user to try anything after an assistant change:**
- Tool schemas, free: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./tests/loader/register.mjs artifacts/qa/check-tool-schemas.mjs`
- Rules compile and simulated writes: the Firebase Rules API `:test` endpoint
  (pattern in the previous session's scratch scripts; owner token from
  `artifacts/tbilisi-acres/live-access.mjs`).
- Cloudinary cut upload contract: `artifacts/qa/cut-upload-check.mjs`
  (uploads and deletes one 8x8 test image).
- Production errors: `npx -y vercel@latest logs --since 30m --level error --json`.
  The route and the turn loop log failures by message only.
- Rules: publish with `firebase deploy --only firestore:rules --account ebazanovi@gmail.com`
  (works from this machine) or the user's console copy-paste, then verify the
  live ruleset equals the repo file (Rules API releases + ruleset source).

## 5. In flight right now: Cinema City edit (conversation c36dd713)

The user (as Emin) opened a new conversation with the price list PDF and the
presentation PDF (`C:\Users\admin\Desktop\Cinema City\`) and asked for type
photos (presentation page 15), per-apartment drawings (price list pages 1-2)
and the market rate. The model proposed **35 cuts** ($0.85). Their manifest
was re-hashed by Claude with the user's go (backup in
`C:\Users\admin\Documents\adress-realty-backups\`). The user's next steps:
reload, open that conversation, press "სურათების მომზადება", confirm drawing
numbers, answer "805's $201,000 is correct", and send a screenshot **before**
"ცვლილებების დადასტურება". Then Claude checks the proposal, the user
confirms, and Claude verifies the live page (type pictures on the plan cards,
a drawing when an apartment is clicked, $4,819/m² on the card, 5 languages,
390px and 1440px).

If preparing the pictures fails, read the production logs first (section 4).

## 6. Next, in order (ask the user before starting each)

1. **Tbilisi Acres edit through the assistant**: Emin said red rows (N1, N2,
   N28, N29 in blocks 2 and 3) are not for sale now (we show them reserved)
   and green rows are sold, including 7, 8 and 21. Files:
   `C:\Users\admin\Desktop\აკრები\Price List - August-Phase 2.xlsx` (downloaded
   from his Google Sheet). A real edit test: the diff should remove or change
   those four and add the sold ones.
2. **Tbilisi Acres phase 1** (`Price list August-phase 1.xlsx`, block 1, from
   $1,990/m²): a new project or part of the existing page; ask the user.
3. **Stage 2b, links**: public Google Drive folders/files fetched server-side
   (the broker picks files), Google Sheets as tables, web pages read by the
   model, a request for a screenshot when a page is drawn by JavaScript (the
   developer's flat.show chessboard is). Write a brief; design note first.
4. **Video**: the user does not want server processing or Cloudinary load.
   Unresolved; discuss options before any brief. Cinema City has videos on
   its Drive (`Cinema City.mp4` drone video, a 30 s studio clip, an event
   video). Today motion is a developer step (repo files + deploy).
5. Office rules editable in the panel; small UI polish as found.

## 7. Useful places

- Cinema City Drive folder id `1iQ9vocuEqvjWKJ00GYaYFXXE6eDAd5M-` (public);
  NEXT's conditions sheet `1UxSoMtBuzDJLwphxRVcr4cZVFrOC42ze6jNNwdFeyWI`.
- Local material: `Desktop\Cinema City\` (price list, presentation, the
  chessboard screenshot, NEXT conditions CSV, 12 renders in `photos\`) and
  `Desktop\აკრები\`.
- Georgian text in shell arguments turns into "?": write a `.mjs` file.
- `artifacts/` is gitignored and holds local scripts and evidence.
