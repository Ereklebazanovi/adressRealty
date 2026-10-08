# Assistant after the first founder edit: delivery report

## Part 1: shared office conversations

Completed 2026-10-08. The user's later instruction narrows sharing to conversations created after this change. Old conversations remain visible only to their owner, with the plain Georgian device-history line. No VIP service account is used and complete draft/file/cut rules remain owner-only.

New conversations mirror only visible user/assistant words and attached filenames from the owner's browser into `assistantConversations/{id}/messages/{index}`. Unicode-safe 6,000-character chunks and 40-chunk write/read pages keep both Firestore documents and HTTP responses bounded. The owner's IndexedDB remains intact. User words reach the mirror before staging or inference; assistant text reaches it at its streamed message/checkpoint. A failed mirror stops a new paid send and leaves the durable local copy. The regression reconstructs a multi-megabyte Unicode history across three response pages.

The list shows starter, project, last activity and spent/reserved spending. Another broker sees full visible history and filenames, with no composer, confirm, deletion or paid controls; it refreshes freely every ten seconds. Mutations still check the original owner's UID. New shared metadata gates foreign ledger reads; old ledgers and all prepared evidence remain private. Deletion removes shared chunks while preserving spending records.

Files: `lib/assistant-transcript.ts`, `lib/assistant/office-store.ts`, `lib/assistant/{store,types}.ts`, `app/api/admin/assistant/route.ts`, `components/admin/assistant-{admin,conversations}.tsx`, `firestore.rules`, `AGENTS.md`, `tests/assistant-office.test.ts`, the paginated mock REST fixture, and QA scripts. AGENTS records the explicitly reversed history decision and the later legacy exception.

Actual gate outputs (complete logs in artifacts/qa):

```text
npm run build: exit 0
[static-projects] 127 assets checked; no repo project names or slugs found.
npm run lint: exit 0, no errors or warnings
npm test: exit 0
ℹ tests 481
ℹ suites 99
ℹ pass 481
ℹ fail 0
Rules API compile: {}
Rules simulations passed: 134; exact captured REST payloads; owner ALLOW, other broker DENY; no live writes or deployment.
+  cloud.firestore: rules file firestore.rules compiled successfully
+  firestore: deployed indexes in firestore.indexes.json successfully for (default) database
+  firestore: released rules firestore.rules to cloud.firestore
+  Deploy complete!
Live rules equal firestore.rules byte-for-byte.
Release: projects/adressrealty-72be6/rulesets/bc35e3e5-e3be-40f3-ad38-80f58a572cc0
SHA-256: 26f9b7f08d42992a02217cea748fddbcf534fed0522919b49a9dafdb9e578c22
```

Published using the explicitly authorized `firebase deploy --only firestore:rules,firestore:indexes --account ebazanovi@gmail.com`; indexes unchanged. Rules simulations cover anonymous refusal, office reads, foreign writes/deletes, private evidence, closed fields, size bounds and claiming another owner's draft. No live project, board or draft was written. No paid model calls. Tool schemas and system prompt are unchanged, so the free schema gate is not applicable to this part.

Compiled Chrome QA: list, read-only conversation, legacy owner conversation and owner composer at both 390 and 1440 px, no horizontal overflow, no browser errors. Eight screenshots: `artifacts/qa/founder-part-1-{list,read-only,legacy,owner}-{390,1440}.png`. Machine assertions: `founder-part-1-browser.json`. Source deployment comparison: `founder-part-1-rules-live.txt`. Final gates: `founder-part-1-{build,lint,test}-pagination.txt`; full Rules output: `founder-part-1-rules.txt`.

The first build hit a transient public cover download timeout; subsequent builds passed. A missing mock sealing key was corrected before all 481 tests passed. Automatic review rejected wider draft/file access and use of the VIP reader; the user's explicit new-only sharing choice removes that dependency. Nothing remains blocked. No push.

## Part 2: free answers in the preview

Completed after Part 1 commit `fd50c53`. Unanswered questions have a bounded 2,000-character answer box and short choice buttons when alternatives are evident. A free owner API action invokes the existing `resolveQuestion` reducer through a conflict-checked `answerQuestion` store method. It writes only the proposal, never the ledger, project or board. The answer also appears in the visible transcript. Answering records words without silently changing facts.

Inspection found that the next request did not automatically carry newly answered questions unless the model called a draft tool. The next office turn now includes only the current recorded question/answer pairs in its user evidence, before counting/claiming. An isolated count mock asserts this and stops before any spending or inference. No new tool or system-prompt schema is introduced.

Picture questions no longer block factual confirmation. For existing-project edits with an unanswered picture decision, the prepared project and displayed diff preserve the original main/gallery/plan/drawing pictures. Numbered drawings that actually reach publication still require their explicit evidence confirmation. Factual questions merely referring to an image remain blockers. Other questions and missing facts appear in plain Georgian beside the confirm button; edit refusal no longer leaks English internal diagnostics. The preview explains that existing pictures will remain.

A durable per-turn notice marker keeps a refused/failed picture-check reply once across automatic/manual attempts and reloads. The retry control uses separate neutral copy, instead of repeating the refusal. Successful later verdicts still appear. The superseded sold mapping was not added; `unavailable` belongs to Part 4.

Files: `components/admin/assistant-question.tsx`, `assistant-review.tsx`, `assistant-admin.tsx`; `lib/assistant-questions.ts`, `assistant-review.ts`, `project-draft.ts`, `firebase/project-drafts.ts`, `assistant/{turn,types}.ts`; the assistant API, AGENTS, three new regressions and the updated Georgian deletion-refusal assertion.

Actual outputs:

```text
npm run build: exit 0
[static-projects] 127 assets checked; no repo project names or slugs found.
npm run lint: exit 0, no errors or warnings
npm test: exit 0
ℹ tests 484
ℹ suites 99
ℹ pass 484
ℹ fail 0
Chrome QA: freeAnswers 2; modelCalls 0; liveWrites 0
390/1440 no overflow; no browser errors
```

Full logs: `artifacts/qa/founder-part-2-{build,lint,test}-final.txt`. Screenshots: `founder-part-2-{questions,pictures-can-wait}-{390,1440}.png`; assertions: `founder-part-2-browser.json`. Production compiled UI, isolated mock identity/proposal/media only. No live project, board or draft writes, no paid model calls. Existing rules and tool/system schemas are unchanged, so no new rules deployment or real schema count is required for this part. All gates pass; nothing remains open. No push.
