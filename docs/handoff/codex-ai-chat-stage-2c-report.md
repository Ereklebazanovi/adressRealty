# Stage 2c UI review (2026-10-06)

The assistant now opens directly into a chat with three suggestion chips and
one composer. Its left rail lists conversations with project names and a
publication mark. The row menu has deletion only, with the specified single
confirmation. There is no project selector, initial link/access form, image
purpose selector, editable ceiling or close-conversation action on the screen.

Files prepare locally before sending and appear as removable chips. A chip
can expand to select sheets/pages; hidden and example sheets remain initially
excluded. Sending stages prepared parts through the existing boundary; only
the chosen sheets/pages reach inference.
Every dropped image is uploaded with the current proposal's public/VIP access;
the model chooses which uploaded URLs become project media. Unused images do
not enter the proposal. The retention sentence appears once in the first
assistant reply after files, instead of below the composer.

The chat stays centred and the composer stays on screen. Work shows one plain
animated line, without counters or step lists. Questions appear in assistant
messages. A small cost chip shows actual cost, or the reserved upper bound
when usage is unknown. A ceiling refusal offers a confirmed $2 increase;
confirmation does not resume inference. The existing spending calculations,
25-call guard, hourly counter and `maxDuration = 300` remain.

The preview appears only after actual proposed content. It shares the public
card's heading and price components, with photo, location, from-price and
apartment counts. Long payment prose is shortened in the card and available
in full in folded details. Blocks, plans, drawings, photos and other facts
start collapsed. Edits put “იყო → იქნება” changes first. The publication button
remains enabled when information is missing; pressing it opens a short list
and a hint to ask in chat, without writing anything. Drawing-number confirmation
and the final conflict-checked publication paths remain office actions.

At 390px, a menu opens conversations and the “პროექტი” pill opens a bottom
sheet. Native dialogs handle focus and Escape for the sheet and confirmations.
The admin shell's workspace mode pins this chat's composer while preserving
other screens' layout and navigation. Palette and typefaces are unchanged;
the reveal and working animation respect reduced motion.

## Drafts and deletion

The first message creates a private `conversation-<id>` placeholder with public
access. No draft or upload is created by merely attaching a file. A provisional
link cannot be published. `set_project_facts.slug` proposes a validated real
link for a new project; the office can change it in the preview. There are still
exactly twelve model tools. Visibility remains an office action, with all
referenced image access checked before a change. Edit links and access stay fixed.

An untouched conversation can use `start_edit` to select the project named in
the message. Questions asked while identifying it survive the transition; a
proposal with existing project work cannot be switched to another project.
Existing motion, loop and film are preserved.

The conversation list returns compact metadata, not every apartment board.
Reload restores the active local conversation without inference. Publication
sets an optional signed, monotonic `published` ledger flag; older ledgers still
verify. Legacy closed conversations are identified as stopped and direct the
office to a new conversation.

Deletion atomically closes the ledger and deletes the owner/version-checked
private proposal, then deletes its staged reading-service files and IndexedDB
history/originals. It never deletes a published project or board. Spending and
claims remain. Failed file deletions retain their manifests for next-visit
cleanup, including after the draft is gone. No new collection or index was added.

## Rules to publish after review

Changed rule paths:

- `projectDrafts/{draftId}`: new proposals may change a valid slug and access;
  existing edits retain both and their immutable base. Slug validation now
  matches the tool's bounded grammar.
- `assistantUsage/{uid}/conversations/{conversationId}`: accepts the optional
  boolean `published` flag and prevents reverting it once true. Existing
  monotonic spending, call count and closure checks remain.

These changes need publishing before the new draft operations work:

```sh
firebase deploy --only firestore:rules
```

This command was not run. Rule verification here is structural and mocked,
not a live Firebase deployment.

## Validation and screenshots for Claude

`npm run build`, `npm run lint` and `npm test` passed: **421 tests**, including
34 assistant tests. New coverage checks provisional links, edit selection,
invalid/edit renames, photo access, version conflicts, publication marks,
atomic deletion with retained spending, and a ceiling event before inference.

Compiled browser QA passed with all non-local services intercepted and an
injected model. It covers the phone conversation menu, chip removal, manual
link changes, reload without inference, blocked
publication, stale confirmation refusal, new/edit confirmation, motion
preservation, delete cancellation and completion, local-history removal,
cancelled/confirmed ceiling increase without another model call, VIP upload before
inspection and an unused image remaining outside project media. Phone checks
found no horizontal overflow and keep the ceiling action above the composer.
Cinema City screenshots use mocked facts from
the checked Acres fixture; no real Cinema City extraction was performed.

Reproduce locally:

```sh
npm run start -- -p 3100
node --import ./tests/loader/register.mjs scripts/qa-assistant.mjs
```

All sixteen screenshots are local in the ignored `artifacts/qa` directory:

| State | 1440px | 390px |
| --- | --- | --- |
| Empty | [Desktop](../../artifacts/qa/assistant-2c-empty-1440.png) | [Phone](../../artifacts/qa/assistant-2c-empty-390.png) |
| Files attached | [Desktop](../../artifacts/qa/assistant-2c-files-1440.png) | [Phone](../../artifacts/qa/assistant-2c-files-390.png) |
| Thinking | [Desktop](../../artifacts/qa/assistant-2c-thinking-1440.png) | [Phone](../../artifacts/qa/assistant-2c-thinking-390.png) |
| New preview | [Desktop](../../artifacts/qa/assistant-2c-new-preview-1440.png) | [Phone](../../artifacts/qa/assistant-2c-new-preview-390.png) |
| Edit preview | [Desktop](../../artifacts/qa/assistant-2c-edit-preview-1440.png) | [Phone](../../artifacts/qa/assistant-2c-edit-preview-390.png) |
| Blocked publication | [Desktop](../../artifacts/qa/assistant-2c-blocked-1440.png) | [Phone](../../artifacts/qa/assistant-2c-blocked-390.png) |
| Delete dialog | [Desktop](../../artifacts/qa/assistant-2c-delete-1440.png) | [Phone](../../artifacts/qa/assistant-2c-delete-390.png) |
| Ceiling message | [Desktop](../../artifacts/qa/assistant-2c-ceiling-1440.png) | [Phone](../../artifacts/qa/assistant-2c-ceiling-390.png) |

`artifacts/qa/assistant-2c-browser-result.json` records the assertions. No paid
call, live write, real upload, rules deployment or push was performed. The
guide, board editor and old AI import screen are unchanged. Stage 2b links and
video processing are not included. No locked rule was broken; AGENTS records
the approved stage 2c interaction decisions. Claude reviews these screenshots
before any push or real project conversation.
