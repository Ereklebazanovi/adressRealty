# AI assistant in the panel, stage 2: the model drives the tools (no screen)

Read `AGENTS.md`, `docs/handoff/codex-ai-chat-stage-1.md` and
`docs/handoff/codex-ai-chat-stage-1-report.md` first. Stage 1 is live: the
`projectDrafts` rule is published and the tools are in `lib/project-draft*.ts`.

## Why

Stage 1 proved the tools can express a whole real project and refuse what
breaks the rules. Stage 2 proves that **Claude, given a developer's real
files and a few words from the office, uses those tools well**: right
apartments, right facts, sensible photos, honest questions about what is
missing, at a known cost. Still no screen. If this stage does not work, we
stop and fix it before any UI is built (that is the lesson of the first
attempt).

## What to build

### 1. The assistant core (`lib/assistant/`, server-only)

A reusable agent loop that stage 3's chat route will call unchanged:

- Official Anthropic SDK, `claude-opus-5-5`, adaptive thinking, effort set
  explicitly (start at `medium`; measure `low`), streaming with
  `finalMessage()`, `maxRetries: 0` like `lib/ai-import-server.ts`.
- Tools: exactly `PROJECT_DRAFT_TOOLS`, executed by `dispatchDraftTool`
  against a `DraftToolContext`. `strict: true`; forced `tool_choice` is not
  available on this model, use `auto`.
- System prompt (frozen, cached with `cache_control`, tools before it so the
  prefix is stable): who the office is; replies to the office **in Georgian**,
  short and plain, no technical words ("draft", "tool", "token", "Firestore");
  the copy rules; never invent a number, a status or a drawing label; ask the
  office (`ask_office` plus a plain question in the reply) when a file is
  incomplete or ambiguous; never claim anything is published or saved, the
  office confirms; content only.
- File input: PDFs as `document` blocks, images as `image` blocks,
  Excel/CSV as text tables through the existing free workbook reader (no
  model needed to read cells). Reject anything else with a plain message.
- Compact context: `get_draft` and `get_project` must return a **summary**
  (counts per block/status/plan, "from" figures, missing items, problems) by
  default, and apartment rows only on request (add an optional
  `include_units` / filter input). Today `get_draft` returns every unit on
  every call; with 1,000 apartments that is a large, repeated cost.
- Hard limits per conversation: a dollar ceiling (default **$3**), a maximum
  number of model turns (default 25), and a stop that reports what was done
  so far. Cost from `usage` including cache writes and reads, as in
  `lib/ai-import.ts`. No automatic retries of a paid call.

### 2. A local harness (`scripts/assistant-run.mjs`), the "screen" for now

- Runs the core against a **local** draft store (a JSON file implementing the
  same `DraftToolContext`), so stage 2 writes nothing live. Read-only access
  to published projects is allowed for `list_projects` / `get_project`
  (fixtures or a read-only fetch).
- Input: a folder of files and an opening message in Georgian. Interactive:
  the assistant's Georgian replies and questions are printed; the person at
  the keyboard answers; the conversation continues. A `--script` option
  replays saved answers for repeatable runs.
- Photos: real uploads happen in stage 3. Here each image gets a stable
  placeholder URL in the exact Cloudinary shape the tools accept, mapped back
  to its file name in the run log.
- Prints after every turn: tokens, dollars so far, the ceiling. Saves the
  whole transcript, tool calls, tool results and final draft summary to
  `artifacts/assistant-runs/<timestamp>/`.
- Asks for confirmation before the first paid call, showing the estimated
  input size (count tokens first).

## How to prove it (each paid run needs the user's explicit go)

1. **Free first:** unit tests with a mocked SDK (tool loop, ceiling stop,
   turn limit, Georgian reply contract, unsupported files, compact
   summaries). build, lint, test.
2. **Acres, known answer.** Files: `C:\Users\admin\Desktop\აკრები\ფასები .pdf`
   plus the phase 2 presentation. Opening message in Georgian like a founder
   would write it. Compare the resulting draft with the live Acres fixture:
   apartments (all 129, statuses, prices), facts, texts. Report every
   difference and what the assistant asked. Expected cost: well under $3.
3. **An edit by conversation.** On the Acres fixture: "N7 მე-3 ბლოკში
   გაყიდულია და ჩაბარება 2030-ის მეორე კვარტალია". The edit diff must contain
   exactly those two changes.
4. **Cinema City, unknown answer** (the real test, run with the user):
   `C:\Users\admin\Desktop\Cinema City\` (price list PDF covering floors 4 and
   8 only, plus a screenshot of the developer's live availability chessboard;
   Claude will add the presentation and renders before the run). The
   assistant should notice the price list covers two floors, take statuses
   from the chessboard, and ask about grey "not available" apartments and
   whether prices include renovation, instead of guessing.

## Guards

- No live writes, no Cloudinary uploads, no new admin screen, no push.
- `ANTHROPIC_API_KEY` from `.env.local` only; never printed or logged.
- The remaining API credit is about $15 for all of stage 2 and 3; stop and
  report if a single run would exceed its ceiling.

## Done means

Mocked tests and the gate pass; the Acres and edit runs are reported with
their exact cost and every difference; the harness is ready for the
Cinema City run with the user. Commit, do not push; Claude reviews first.
