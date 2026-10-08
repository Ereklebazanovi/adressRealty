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
