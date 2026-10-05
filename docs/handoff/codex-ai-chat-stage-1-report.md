# Stage 1 review report (2026-10-06)

Stage 1 adds private server-side proposals and validated tools. No model calls,
screen changes, rule deployment, live writes or push were performed. The Acres
fixture was captured from the two public REST documents, read-only.

## Tools and files

`lib/project-draft.ts` owns the pure draft model, summaries, tool operations,
publication validation and plain-language edit diff. `lib/project-draft-tools.ts`
defines and enforces 12 JSON schemas, all closed with
`additionalProperties: false` at every object level:

| Tool | Input |
| --- | --- |
| `list_projects` | Empty object |
| `get_project`, `start_edit` | Project slug |
| `get_draft` | Empty object |
| `set_project_facts` | Optional name, developer, location, district, status, handover, floors, amenities, map query, market rate |
| `set_texts` | Optional about, highlight, image alt; each needs `ka` |
| `set_units` | Mode and canonical rows; optional missing-row policy, source filenames and board filename |
| `set_plan_names` | Board group, five display names, picture; optional initial stable ID for a new group |
| `add_photos` | Uploaded URLs and image kinds; optional main URL |
| `add_layout_images` | Uploaded drawing URL, area, block, proposed numbers; printed-label evidence required for numbers |
| `ask_office` | Question ID and question |
| `resolve_question` | Question ID and office answer |

`lib/firebase/project-drafts.ts` handles owner-scoped broker-token REST reads,
single-attempt writes and deletes with updateTime preconditions, and the
function-only `applyEdit`. `app/api/admin/drafts/route.ts` authenticates through
`verifyAdmin`: GET lists own drafts or gets `?id=...`; POST accepts `create`
or `apply`; DELETE requires `id` and `updateTime`. Read-only project tools can
be applied without a draft ID. Mutations require the draft ID and reviewed
`updateTime`; a refused batch persists nothing. No confirmation action exists.

`lib/project-save.ts` shares the existing project/board save payloads and board
validation with their browser SDK writers in `lib/firebase/projects-admin.ts`
and `lib/firebase/availability-admin.ts`. `lib/firebase/collections.ts` names
the new collection. Existing screens and editor behavior are unchanged.

`tests/project-draft.test.ts` exercises every tool, five-language copy
refusals, grouped row errors, omitted apartments, media access, drawing
confirmation, authentication, ownership, optimistic conflicts, transaction
races and the 1,000-apartment size bound. The full public snapshots are in
`tests/fixtures/project-drafts/tbilisi-acres.json`.

## Acceptance and brief corrections

- The written tool sequence reconstructs all 129 Acres apartments and every
  other project field except the explicitly approved motion exclusion,
  ignoring updatedAt, updatedBy and order, with zero publication problems.
- The edit diff has exactly three changes: one apartment sold, handover
  2030 Q4 to 2030 Q2, and another gallery photo selected as main.
  The mocked sale-only apply verifies motion, loop and film are unchanged.
  Either moved source updateTime refuses the edit; a commit race is not retried.
- Motion remains a developer/deployment step, per the user's clarification.
  This is recorded in AGENTS.md. Edit drafts preserve it unchanged.
- Name and developer are Latin-script strings in the actual ProjectDoc,
  rather than Localized maps. The code's existing model was retained.
- Existing plan IDs are not derivable from apartment rows, and the fixture's
  stored plan order differs from first appearance on the board. Plan-name
  initial input order sets presentation order; an optional initial ID permits exact
  reconstruction, but cannot change an already assigned or published ID.
- The existing saveProject/saveBoard functions depend on a browser Firebase
  session; calling them separately on the server cannot lock both documents.
  applyEdit reuses their shared payload/validation in one broker-token REST
  transaction with both updateTime preconditions. This also locks the absence
  of a board. It is a function only, never a model tool or route action.

The new `projectDrafts` rule is in `firestore.rules`. It must be published
before draft persistence works:

```sh
firebase deploy --only firestore:rules
```

This was deliberately not run. No live test draft was created or deleted.
Rules deployment and a live draft smoke test remain for separately authorized
work after Claude's review. No new composite index is needed: draft listing
filters only on ownerUid and does not order by another field.

Validation: `npm run build`, `npm run lint` and `npm test` passed. The suite
has 387 passing tests, including 24 stage 1 tests; the build's static-bundle
scan passed. The pre-existing modification to the source handoff was left
outside this commit.
