# AI assistant in the panel, stage 1: drafts and tools (no model, no screen)

Read `AGENTS.md` in full first, then this brief. Build only stage 1.

## Why

The founders (Gubi and Emin) will run the site's content by talking to an AI
assistant that lives in the admin panel: chat on the left, the draft or the
proposed change on the right, one confirm button. Not only for new projects:
they will ask it about any published project ("how many 2-bedroom apartments
are free in Acres?") and ask it to change one ("mark N7 sold", "handover is
2030 Q2", "make this photo the main one"). The user is the site's developer;
adding and editing projects must stop being his job. The assistant changes
content only (projects, apartments, photos, drawings, texts), never code,
design, rules, leads or settings, and it never publishes, saves or deletes
anything by itself: every change is a proposal a broker confirms. The first attempt (the six-step guide with a paid package reader)
failed because the screen was built first and tested on a real project last.
This time we build bottom-up, and every stage must pass on real data before
the next one starts:

1. **Stage 1 (this brief):** a server-side project draft and a small set of
   validated "tools" that change it. No Anthropic calls, no new screen.
2. Stage 2: the model drives these tools from developer files, still without
   a screen. Cost and accuracy measured.
3. Stage 3: the chat screen.

The point of the system is that nobody relays questions any more: the user
(the developer of this site) must not have to tell the founders "this is
missing, ask the developer". The draft itself must always know what is
missing or doubtful (no full apartment list, a price list covering two floors,
unknown handover, red rows of unknown meaning) and say so in plain terms, so
the chat can ask the founders directly. `get_draft` and `ask_office` exist for
exactly this.

The model will only ever act through these tools. Whatever the tools refuse,
the model cannot do. So the tools carry every rule: copy rules, the board
reader's validation, the drawing-number rule, VIP photo rules, and "never
publish, never delete, never touch another project".

## What exists (reuse it, do not duplicate it)

- `parseProjectDoc`, `projectProblems` (`lib/projects.ts`): field-by-field
  validation of a project.
- `validateProposedBoard`, `completeBoard` and the grouped issue helpers
  (`lib/availability-import.ts`): apartment rows.
- `projectWithBoard`, `plansFromBoard` (`lib/project-board.ts`): plan groups
  and "from" figures derived from available apartments.
- `newProjectProblems`, `projectFromImportedBoard` (`lib/project-onboarding.ts`):
  what blocks publication.
- `publishProject` (`lib/firebase/project-publish.ts`): the one atomic create
  of project + board, refusing an occupied slug.
- `verifyAdmin` + `bearerToken` (`lib/firebase/verify-admin.ts`): proves a
  broker. Server writes go through Firestore REST **with the broker's own ID
  token** (pattern: `lib/firebase/ai-import-budget.ts`). The service account
  stays read-only.
- `/api/cloudinary/sign`: photo uploads. Public vs VIP photo checks in
  `lib/cloudinary.ts` (`publicPhotosAreOpen`, `vipPhotosAreProtected`).
- Layout drawings: `lib/layout-images.ts`, `layoutMatchFor`.

## What to build

### 1. `projectDrafts/{draftId}` (new collection)

One document per draft. A draft is either a **new project** or a **proposed
change to an existing one** (`kind: "new" | "edit"`; an edit records the slug
and the `updateTime` of the project and board it was based on). Fields: owner
uid, created/updated timestamps, slug, the project fields, the apartment
units, source file names, open questions for the office, and per-item
confirmation flags (see tools).
Broker-only: `isAdmin()` may create, get, list its own and update its own;
no public read; no delete except the owner. Keep the document well under
Firestore's 1 MiB (1,000 apartments must fit).

Add the rule to `firestore.rules` and state in your report that it must be
published (`firebase deploy --only firestore:rules`); nothing works until it is.

### 2. `lib/project-draft.ts` (pure, no I/O)

The draft type and one pure function per tool: `(draft, input) -> { draft,
result }`. `result` is written for a model to read: short, factual, in
English, listing what changed, what was refused and why, and the current
problems. Every function validates with the existing parsers above; none of
them writes anywhere.

### 3. The tools (`lib/project-draft-tools.ts`)

JSON Schema definitions (strict, `additionalProperties: false`) plus a
dispatcher that runs the pure functions. Exactly these:

| Tool | Does | Refuses |
| --- | --- | --- |
| `list_projects` | Every project the broker can see: slug, name, visibility, status, apartment counts by status, "from" price, what is missing (no film, no drawings, unknown handover...). Read-only. | - |
| `get_project` | One published project and its board, read-only, in the same summary shape as `get_draft`. | - |
| `start_edit` | Opens an `edit` draft from a published project (snapshot + its `updateTime`s). All tools below then work on that draft. | VIP projects unless the broker's session can read them. |
| `get_draft` | Summary: facts, counts per block and status, plan groups with "from" price and area, photos, drawings, open questions, `newProjectProblems`. | - |
| `set_project_facts` | Name, developer, location and district (`Localized`), status, handover year/quarter, floors, amenities (closed `Amenity` set), map query, market rate. | Values `parseProjectDoc` drops; unknown amenities. |
| `set_texts` | `about`, `highlight` (payment terms, prose), image alt. `ka` required, other locales optional. | Text breaking the copy rules: em dash, `ლოტი`/`лот`/"lot", "boutique" in any language, "Address Realty". Return the offending phrase. |
| `set_units` | Replace or merge apartments (block, number, floor, area, plan, price or null, status, views). Merge is by block + number. | Rows `validateProposedBoard` rejects, issues **grouped by message** with counts and examples, never hundreds of lines. Missing apartments are never deleted silently: a replace that drops rows must say so and needs `missing: "keep" or "sold"`. |
| `set_plan_names` | Display names (5 locales) and a type picture per plan group derived from the board. | Plans not on the board. |
| `add_photos` | Already-uploaded Cloudinary URLs with `ImageKind`, choose the main photo. | Open photos on a VIP draft, closed photos on a public one. |
| `add_layout_images` | Drawings tied to an area and/or block. Apartment numbers may be **proposed** only with `printed_label` evidence; they stay unconfirmed until a broker confirms. | Numbers without evidence; any number marked confirmed by the tool itself. |
| `ask_office` / `resolve_question` | Record a question the AI cannot decide (e.g. "the red rows: reserved or sold?") and its answer. | - |

There is no publish, save or delete tool, and no tool that reads or writes
another broker's draft, leads, contacts, settings or pages. Reading published
projects is allowed; changing one only ever happens through an `edit` draft.

### 4. `/api/admin/drafts` (Route Handler)

Broker-only (`verifyAdmin`). Actions: create, list own, get, apply one or
more tool calls, delete own draft. Writes through REST with the broker's
token and an `updateTime` precondition; a stale write returns a conflict and
is never retried automatically. `runtime = "nodejs"`.

### 5. Publication path (function only, no button)

`draftToPublishable(draft) -> { project, units, problems }` that the existing
`publishProject` can take unchanged. Unconfirmed drawing numbers and open
questions count as problems.

For an `edit` draft: `draftDiff(draft) -> { project changes, apartment changes,
problems }` in plain terms ("N7: available -> sold", "handover: 2030 Q4 ->
2030 Q2"), and `applyEdit(draft)` that saves through the existing project
save and the existing conflict-checked board transaction, refusing if either
`updateTime` moved since `start_edit`. Function only; the confirm button is
stage 3.

## Guards

- No Anthropic calls, no new admin screen, no change to the public site.
- No live data writes except creating and deleting your own **test draft**
  after the rules are published, and only with the user's go.
- The service account is not used for writes.
- Do not change the existing guide, the board editor or `/admin/ai-import`.

## How to prove it

1. Unit tests for every tool: accepted input, each refusal above, copy-rule
   violations in all five languages, grouped board errors, missing-row
   handling, VIP photo refusal, unconfirmed numbers blocking publication.
2. **The Tbilisi Acres test.** Take a read-only snapshot of the live
   `projects/tbilisi-acres` and `availability/tbilisi-acres` as a fixture.
   Write the sequence of tool calls a careful broker would make (facts, texts,
   129 units, plan names, photos, drawings as area-only examples, the 2030 Q4
   handover as an answered question). Applied to an empty draft, the result
   of `draftToPublishable` must equal the live documents field for field
   (ignoring `updatedAt`, `updatedBy`, `order`), with zero problems.
3. **The edit test.** `start_edit` on the Acres fixture, then: mark one
   apartment sold, change the handover quarter, make another gallery photo
   the main one. `draftDiff` must list exactly those three changes; a fixture
   whose `updateTime` moved after `start_edit` must make `applyEdit` refuse.
   `list_projects` on the fixtures must report what each project is missing.
4. The same sequence with deliberate mistakes (an em dash in `ka`, a row with
   a negative price, a VIP draft with an open photo, a drawing number without
   evidence) must be refused with clear results.
5. build, lint and test pass.

## Done means

Stage 1 passes the Acres test, the edit test, the refusal tests and the gate; the rule for
`projectDrafts` is in `firestore.rules` with the publish command named; one
short report lists the tool schemas, the files, and anything in this brief
you think is wrong. Commit, do **not** push: Claude reviews first.
