# AI assistant in the panel, stage 2: the chat (brain + screen)

Read `AGENTS.md`, `docs/handoff/codex-ai-chat-stage-1.md` and
`docs/handoff/codex-ai-chat-stage-1-report.md` first. Stage 1 is live: the
`projectDrafts` rule is published and the tools are in `lib/project-draft*.ts`.

## What the user wants (read this twice)

A broker opens the admin panel and finds a chat that feels like claude.ai:
drop the developer's files (PDF, Excel/CSV, images), write in Georgian, Claude
answers in Georgian, asks what it cannot decide, and the project fills in on
the right. Changes to published projects work the same way ("N7 is sold").
Nothing reaches the site until the broker presses one confirm button.

The first real use is **the user himself adding Cinema City through this
chat, as if he were a founder**. There is no separate rehearsal on Tbilisi
Acres and no paid test run during the build. The user's remaining API credit
is about $15; it must last.

## Step 0: a design note before any code (no code in this step)

Write `docs/handoff/codex-ai-chat-stage-2-design.md`, at most two pages, and
stop for Claude's review. It must answer, with numbers:

1. **Getting files to the model.** Vercel route bodies are limited to about
   4.5 MB, and developer PDFs are 2-20 MB. How do files get from the browser
   to the model? Reuse what exists where possible: the browser preparation in
   `lib/ai-import-prepare.ts` (PDF pages, white-ground images, the free
   workbook reader for Excel/CSV), Cloudinary signed uploads for photos
   (`/api/cloudinary/sign`), and/or the Anthropic Files API.
2. **Conversation history.** Where it lives (browser IndexedDB, a new
   Firestore collection, the draft), how a reload or a second device behaves,
   and what is never stored (developer content in spending records).
3. **Cost per turn.** The model is `claude-opus-5-5` ($4 / $20 per million,
   cache reads $0.20). Documents re-sent on every turn are the main cost:
   explain the caching (stable tools + system prompt prefix, conversation
   prefix) and estimate the cost of a Cinema City conversation (one 2-page
   price list, a ~30-page presentation, a screenshot, ~10 turns).
4. **Time limits.** A turn with tools may take minutes; how it fits Vercel's
   function duration and how the screen shows progress.
5. **Screen.** A rough layout: chat left, draft/diff right, confirm button;
   what the broker sees on phone width (the panel is laptop-first).

## Then build (after Claude approves the note)

- **Brain (`lib/assistant/`, server-only):** official Anthropic SDK,
  `claude-opus-5-5`, adaptive thinking, effort set explicitly, streaming with
  `finalMessage()`, `maxRetries: 0`. Tools are exactly `PROJECT_DRAFT_TOOLS`
  through `dispatchDraftTool` and the stage 1 store. System prompt (frozen,
  cached): replies to the office in plain Georgian with no technical words
  ("draft", "tool", "token", "Firestore"); the copy rules; never invent a
  number, status or drawing label; ask instead (`ask_office` plus a plain
  question); never claim anything is published or saved.
- **Compact tool results:** `get_draft` / `get_project` return a summary by
  default and apartment rows only on request. Today `get_draft` returns every
  unit on every call; with 1,000 apartments that is a large repeated cost.
- **Spending guards:** a per-conversation ceiling (default $3, visible on
  screen in dollars and cents, Georgian), a turn limit, cost from `usage`
  including cache writes and reads, no automatic retry of a paid call, and
  the existing hourly limit pattern (`aiImportUsage`) or an equivalent with
  its rule named for publishing.
- **Screen:** `/admin/assistant`, linked in the menu as "ასისტენტი". Chat,
  file drop, the draft summary or edit diff, open questions, and the confirm
  button: for a new project it calls the existing `publishProject`; for an
  edit, `applyEdit`. Photos dropped in chat are uploaded to Cloudinary
  (public or VIP correctly) before the model sees them.
- Do not change the existing guide, the board editor or `/admin/ai-import`.

## How to prove it (free)

Everything with a mocked SDK: the tool loop, the ceiling stop, the turn
limit, Georgian reply contract, unsupported files, compact summaries, the
confirm paths (new and edit), conflict refusal, VIP photo handling. build,
lint, test. Screenshots of the chat at 1440px with a mocked conversation.

**No paid Anthropic call at all.** The first paid call is the user's Cinema
City conversation, after Claude's review.

## Done means

The design note was approved; the chat works end to end with a mocked model;
the gate passes; any new Firestore rule is in `firestore.rules` with the
publish command named. Commit, do not push; Claude reviews first.
