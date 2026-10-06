# Assistant screen, stage 2c: make it feel like claude.ai

Read `AGENTS.md` and `docs/handoff/codex-ai-chat-stage-2-report.md` first. The
brain, tools, spending guards and rules from stage 2 stay. This stage is the
screen, plus the two data changes it needs.

## Why

The user opened `/admin/assistant` before the first real project and found it
confusing: a project dropdown, a ceiling input with its own button, "close
conversation" (he pressed it by accident and the conversation was dead), an
image-purpose select, footnotes under the composer, and a right panel full of
"დასაზუსტებელია" rows before anything was said. The founders would be lost.
The bar is claude.ai: a list of conversations, one chat, one input, and the
result appearing beside the chat only when there is something to show.

## The screen (desktop, 1440px)

```
┌──────────────┬──────────────────────────────────┬─────────────────────────┐
│ + ახალი      │                                  │ (appears after the      │
│   საუბარი    │   chat, centred, max ~760px      │  first proposal)        │
│              │                                  │                         │
│ Cinema City  │   assistant / office messages    │  project preview, in    │
│ Tbilisi Acres│   "ფიქრობს..." while working     │  the site's own card    │
│  ✓ განთავსდა │                                  │  style: photo, name,    │
│ ...          │                                  │  location, from-price,  │
│              │ ┌──────────────────────────────┐ │  counts, plans, blocks  │
│              │ │ 📎  დაწერეთ...          [ ↑ ] │ │                         │
│              │ └──────────────────────────────┘ │ [ საიტზე განთავსება ]   │
└──────────────┴──────────────────────────────────┴─────────────────────────┘
```

- **Left: conversations.** "+ ახალი საუბარი" on top; each row shows the
  project name (or "ახალი საუბარი" until one is known) and a "განთავსდა" mark
  once published/applied. A row menu (⋯) with **წაშლა** only. Delete asks once
  ("საუბარი და შეთავაზება წაიშლება. საიტზე არაფერი შეიცვლება.") and then
  removes the draft, its staged files and the local history. There is no
  "close conversation" anywhere; spending of a deleted conversation stays in
  its ledger (the rules already make that monotonic).
- **Centre: the chat.** Empty state: a short greeting and three suggestion
  chips ("ახალი პროექტის დამატება", "არსებული პროექტის შეცვლა", "კითხვა
  პროექტებზე"). Composer: one textarea, a paperclip, a send button; attached
  files are chips above the input with an ✕. While the model works, one
  animated line in the chat ("კითხულობს ფასების სიას..."), no counters or
  step lists. Questions the assistant asks live in its message, not in a
  second panel.
- **Right: the preview, only when it exists.** Hidden until the first
  proposal; then it slides in and looks like the project on the site (reuse
  the public card/summary components and tokens where possible, not a form of
  label/value rows). Details (blocks, plans, drawings) collapsed by default.
  An edit shows "იყო → იქნება" lines instead. One primary button. If
  publication is blocked, the button stays enabled and pressing it shows a
  short plain list of what is missing, with a hint to ask the assistant; no
  permanent problem list.
- **Cost:** a small muted chip near the composer, e.g. "$0.86". The ceiling is
  not editable on this screen. When a call would exceed it, the chat says so
  plainly with one button "ზღვრის გაზრდა $2-ით" that asks for confirmation.
- No footnotes under the composer. The file-retention sentence moves into the
  assistant's first reply after files are attached, once.
- Phone (390px): conversations behind a menu button, chat full width, the
  preview as a bottom sheet opened by a "პროექტი" pill.
- Locked palette and typefaces; Georgian only; no technical words.

## Data changes this needs

1. **No form before chatting.** A conversation starts without a slug or a
   project. The draft is created on the first message with a provisional
   slug; the assistant proposes the real one from the project name (new tool
   or a `set_project_facts` field, validated like any slug), and the office
   can change it in the preview before publishing. Allow slug changes for
   `kind == 'new'` drafts only in the `projectDrafts` rule; edits keep their
   slug. Visibility defaults to public, with a VIP switch in the preview.
2. **Images need no purpose select.** Every dropped image is uploaded with the
   draft's access (public or VIP) and the model decides which become photos;
   unused uploads (a screenshot of a price board) are never referenced.
   Changing a draft to VIP must re-check photo access as today.
3. A conversation is not bound to one project at creation: "N7 in Acres is
   sold" in a fresh conversation uses `start_edit`.

## How to prove it (free)

Mocked model only. Screenshots at 1440px and 390px of: the empty state; a
conversation with files attached; the "ფიქრობს" line; a new-project preview;
an edit preview; the blocked-publication list; the delete dialog; the
ceiling message. build, lint, test. Name any rule change and the publish
command. Commit, do not push; Claude reviews first.
