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

## Part 3: developer originals and one combined picker

Completed after Part 2 commit `8664c73`. One shared `DEVELOPER_FILE_HOSTS` list starts with exactly `showfiles.net`; client detection and server initial/redirect validation both consume it. Direct HTTPS JPEG/PNG/WebP/PDF originals join the existing Google adapter, HMAC owner/expiry tickets and bounded binary stream. No Google key or resource-key header reaches a developer host. DNS pinning remains omitted; resolution refuses private/reserved targets at every developer hop. IPv6 is normalized before conservative special-purpose/transition refusal ([IANA registry](https://www.iana.org/assignments/iana-ipv6-special-registry/)). MIME, signature, declared/observed sizes and changed ETag/last-modified checks remain enforced. The 80 MiB original and 160 MiB/60-file selection caps remain; oversized files are disabled plainly. No new service or secret is introduced; the existing server-only key signs selections and a missing key retains plain setup copy.

Several pasted links now issue one listing request and one picker. Eligible direct originals start checked, including explicitly pasted PDFs. Successful downloads become ordinary browser attachments through the existing preparation path. Each consumed URL becomes its actual attached filename while the surrounding apartment reference remains intact. Google links use the same small replacement: a folder URL becomes its selected filenames; an explicitly deselected input is named as unselected rather than passed as a fetch instruction. Google folder contract/archive/video heuristics remain unchanged. Partial transfers retain completed originals and require an explicit retry.

Files: `lib/assistant-links.ts`, `lib/assistant/google-{links,link-route}.ts`, `app/api/admin/assistant/links/route.ts`, `components/admin/assistant-{admin,links}.tsx`, AGENTS, `tests/assistant-developer-links.test.ts`, and the real/compiled QA scripts. Existing Google tests still pass. Additional mocks cover PDF and unknown-length originals, exact host/protocol/credential/port restrictions, private and zero-padded reserved IPv6, redirects, signature/MIME/version refusals, ticket ownership/expiry, budgets and numbering.

Actual real public checks through the production adapter (no model, upload or database action):

```text
№406 1VHuay3U.jpg: HTTP 200; image/jpeg; 501155 bytes; 1920x1540; SHA-256 334a55695f8ae1c51871e4a7c0069fd3ee79543c3010e0995b52459c5100ab20
№801 1V6wysKv.jpg: HTTP 200; image/jpeg; 363629 bytes; 1920x1478; SHA-256 561cac4dea706d6d66ecdf718001a93e348b320c6920c441b2242b2fb11002a4
№802 1VHFQg38.jpg: HTTP 200; image/jpeg; 465118 bytes; 1920x1920; SHA-256 962360a81ac81c2cb70eab47a803584d920cfedd0cebb34e13d5789f59351c18
№807 1VHaQcKE.jpg: HTTP 200; image/jpeg; 372666 bytes; 1920x1488; SHA-256 8b55359424a766bb6233dea2190a324f150b779da3e65334012664a615536c12
№808 1VMFPjKo.jpg: HTTP 200; image/jpeg; 376355 bytes; 1920x1488; SHA-256 f8c5b38e08ae05791b6b5dfbd5ad5beaf8d4ce373eeae783c9eaf020c93f51ec
№809 1VMFay3R.jpg: HTTP 200; image/jpeg; 521508 bytes; 1920x1703; SHA-256 c5adb23b2db6354ff2e38d4a41aaf69f076a3de91ecca3154b9333953d39e29a
№810 1VMFQxKr.jpg: HTTP 200; image/jpeg; 280507 bytes; 960x1920; SHA-256 3fba0dad4f606f58822d6fcb7a76608dea11aa924fca34d70d320b9324d291c7
№812 1VD6ysKN.jpg: HTTP 200; image/jpeg; 359219 bytes; 1373x1920; SHA-256 da130865d18162a6ea9e1e65c0c142d55b80e14bd8cc95bf89ba538937b23fa1
№813 1VlaPjKk.jpg: HTTP 200; image/jpeg; 277066 bytes; 924x1920; SHA-256 36bf758233ff9bfc6c069bc507e1f45bbd8d795cffcf4c4caac360409a99906d
№815 1VMFwQKd.jpg: HTTP 200; image/jpeg; 369922 bytes; 1920x1478; SHA-256 2c18e92850c783a8d3486fb6a45ec9e63c4b4ddbd47bad584616f2ecd670c3b9
Real public originals accepted: 10; total 3887145 bytes.
One combined listing: 10 files, all preselected.
Owner-bound signed selection; HTTPS/manual redirect/DNS refusal/MIME/signature/size/stream checks applied.
Paid model calls: 0; live project/board/draft writes: 0; uploads: 0.
```

The actual compiled Chrome picker was also exercised with these ten real originals, after the same flow passed with strict mocks. Both runs: one list request, ten preselected files, ten prepared browser attachments, exact mapping:

```text
№406: 1VHuay3U.jpg
№801: 1V6wysKv.jpg
№802: 1VHFQg38.jpg
№807: 1VHaQcKE.jpg
№808: 1VMFPjKo.jpg
№809: 1VMFay3R.jpg
№810: 1VMFQxKr.jpg
№812: 1VD6ysKN.jpg
№813: 1VlaPjKk.jpg
№815: 1VMFwQKd.jpg
npm run build: exit 0
[static-projects] 127 assets checked; no repo project names or slugs found.
npm run lint: exit 0, no errors or warnings
npm test: exit 0
ℹ tests 488
ℹ suites 99
ℹ pass 488
ℹ fail 0
```

Real evidence: `artifacts/qa/founder-part-3-real.{txt,json}`, supplied URLs in `founder-part-3-links.json`; compiled assertions `founder-part-3-{browser,real-browser}.json`. Screenshots at both widths: `founder-part-3-{picker,attachments}-{390,1440}.png` (mocks), `founder-part-3-real-browser-{picker,attachments}-{390,1440}.png` (actual originals). No horizontal overflow or browser errors. Final gate logs: `founder-part-3-{build,lint,test}-verified.txt`. Tool/system schemas and Firestore rules are unchanged for this part, so no additional schema count or rules deployment is required. No paid model calls, no live project/board/draft writes, no push; nothing remains open.

## Part 4: unreleased apartments have their own status

The reviewed picture-preservation fix `5350cda` is present. `git pull --ff-only` returned `Already up to date.` before continuation.

Added `unavailable` (ka “მიუწვდომელი”, en “Not available”, and Azerbaijani, Turkish and Russian labels) to the shared apartment status contract. Exact developer words NOT AVAILABLE / not available / ხელმისაწვდომი არ არის / მიუწვდომელი / недоступно read as unavailable without a question. The free workbook reader, strict stored/sheet parsers, direct edit, export/template dropdowns and example, review/diffs, compact page code `u`, ordinary reader proposals, assistant mutations and filtered read schemas all accept it. Blank-status choices include it; colour alone determines no status. The assistant and old reader prompts no longer treat unreleased or grey stock as sold. The stale assistant link instruction now describes selected browser attachments and preserved filename mappings.

The public board has a separate dashed outline, label, count and clickable status filter. Only available stock sets advertised minima; cheaper unavailable rows cannot lower either headline figure. No public offer price is shown for unreleased stock. Board-owned plan groups with no available apartments use neutral availability stamps/enquiries in plans, the docked bar and public/VIP selections, rather than claiming a sale. Existing manual sold flags retain their meaning. The editor, selection/offer references and assistant preview also distinguish no availability from sold. The board editor’s accessible labels now use Georgian status names. Existing omission policies (keep or explicitly mark sold) remain explicit office decisions.

No stored document was migrated. Cinema City apartments 406, 801, 807, 809, 810, 812 and 813 were not changed. Emin can correct them in the panel after application deployment. AGENTS records the founders’ decision.

Files: `lib/{availability,availability-import,ai-import,ai-import-compact,ai-import-server,assistant-review,data,dictionary,project-board,selections}.ts`, `lib/assistant/prompt.ts`, public `availability-board`, plan/contact and selection components; office direct edit/template/import/project editor/preview/selection/offer/copy components; compatibility expectations and `tests/unavailable.test.ts`; `scripts/qa-unavailable.mjs`, `scripts/check-unavailable-rules.mjs`, the free schema check, and AGENTS. New tests cover all named words, free workbook/export roundtrip, old statuses, direct edit/diff counts, compact/ordinary proposals, actual tool dispatch/read filtering, minima, public/VIP selections and legacy manual sold plans.

Real free tool/system acceptance (the ordinary count includes the current system prompt; new output prefix preserves historical checks):

```text
ordinary tool schemas accepted: 14; real input tokens 9090
standalone picture-check accepted by real count_tokens: one user message; review_picture_cuts only; adaptive thinking; low effort; no cache controls/history/earlier thinking
source page parts: 3, deduplicated: price list pages 1 + 2; presentation page 15; same owner-page Files API shape
real JPEGs: 35 distinct (30 local PDF drawing crops + 5 existing clean type photos); max long edge 768 px; total 1569653 bytes
real API input tokens (Files placeholders): 26004; conservative file allowance 3 x 6000 = 18000; reserved input tokens: 44004; earlier thinking blocks: 0
output allowance: 10000 tokens (3,000 + 35 x 200, capped at 10,000); maximum output cost $0.200000
warm chat cache: standalone cached tokens 0; buffered fresh input $0.202420; maximum reservation $0.402420; ACCEPTED under $0.50
cold chat cache: standalone cached tokens 0; buffered fresh input $0.202420; maximum reservation $0.402420; ACCEPTED under $0.50
over-cap policy: refuse the whole check before inference; no split, automatic retry or cap increase
(b) not rerun: appendCheckResult and ordinary requestFor are unchanged; preserved real acceptance output in stage-2e-check-1.txt and the report
paid inference calls: 0; Files API uploads: 0; conversation/earlier thinking blocks transmitted: 0
```

Rules do not enumerate apartment statuses: bounded unit lists are validated deeply by application parsers. No rules/index change or extra rules deployment was necessary. Real compile/simulations and deployed-source comparison:

```text
Rules API compile: {}
availability create office ALLOW: SUCCESS
availability create non-office DENY: SUCCESS
availability update office ALLOW: SUCCESS
availability update non-office DENY: SUCCESS
projectDrafts create office ALLOW: SUCCESS
projectDrafts create non-office DENY: SUCCESS
projectDrafts update office ALLOW: SUCCESS
projectDrafts update non-office DENY: SUCCESS
unavailable rules simulations: 8 passed; unchanged rules accept the fourth status; no live writes or deployment.
Live rules equal firestore.rules byte-for-byte.
Release: projects/adressrealty-72be6/rulesets/bc35e3e5-e3be-40f3-ad38-80f58a572cc0
SHA-256: 26f9b7f08d42992a02217cea748fddbcf534fed0522919b49a9dafdb9e578c22
No project, board or draft writes.
```

Visual QA mounted the actual public/office components on an ephemeral local fixture route, removed in `finally` and absent from the final build. Four displayed statuses/counts, unavailable/available filtering, no strike or price on unreleased stock, $120,000 / 60 m² minima despite $1 / smaller unreleased rows, zero headline for wholly unreleased stock, neutral plan/selection stamps and enquiries, direct editor choice, workbook review and preview counts all passed. Fourteen screenshots at 390/1440: `artifacts/qa/founder-part-4-{board,filter,plans,selection,editor,import,assistant}-{390,1440}.png`. Screens were inspected; no horizontal overflow or browser errors. Assertions: `founder-part-4-browser.json`.

Final gates (all exit 0):

```text
npm run build: passed
[static-projects] 127 assets checked; no repo project names or slugs found.
npm run lint: no errors or warnings
npm test: 493 tests, 99 suites, 493 pass, 0 fail
```

Logs: `artifacts/qa/founder-part-4-{build,lint,test}-verified.txt`. The old test expecting “not available or grey” to mean sold was updated to the founders’ superseding decision; no test was weakened to permit incorrect statuses. No paid calls, live project/board/draft writes or push. Part 4 is complete; the separately requested whole-assistant free QA is recorded below.


## Final free assistant QA after Part 4

Part 4 was committed separately as `ac90404` before this pass, with the reviewed `5350cda` fix already pulled. The remaining status-count omission found in the comparison audit was the new-project guide's first-upload summary: it showed only available/reserved stock. It now shows all four counts, verified by restoring a browser-local four-apartment draft on the actual guide at 390/1440 px. No live document was changed.

Added a regression at the actual `ProjectDraftStore.applyEdit` transaction boundary, with strict mocked Firestore: a free factual answer plus an unanswered picture question permits confirmation, applies the handover and an unavailable apartment, preserves published cover/gallery/apartment drawings/type pictures/motion, and leaves spending unchanged. This pins the reviewed plan-picture fix rather than only testing the preview.

| Requested scenario | Final check and boundary |
| --- | --- |
| New project from Drive folder | Actual public Cinema City folder listed through the production adapter; real price-list PDF downloaded and prepared by the compiled browser. Its filename replaces the folder URL in the counted/mirrored office message. Proposal tools, staging, model replies and publication are mocked. The proposal deliberately uses the repository's 129-apartment fixture, **not real extracted Cinema City figures**. Missing handover blocks publication, a free answer reaches the next counted turn, stale confirmation is refused, then the mocked publication succeeds. |
| Existing project edit | Actual turn/tool dispatch opens the fixture project, merges one changed apartment and shows the before/after review. An open picture question permits the mocked confirm. The actual-writer regression above proves published media survives the transaction. |
| Free answers and open picture question | Preview answer saves without another model invocation; next counted request includes it. Factual questions still block; picture questions show the plain preservation line and allow facts/apartments to be confirmed. Notice deduplication, answer ownership/version locks and no spending changes pass in the full suite. |
| Ten showfiles URLs in one message | Strict mocks passed first; then all ten real JPEGs passed through the production HTTPS/DNS/redirect/ticket/MIME/signature/size adapter and ordinary browser preparation. One picker, all ten checked, exact apartment-to-filename mapping, no model/staging/upload/write request. |
| Second office account | Distinct mocked `qa-viewer` opens the exact visible transcript mirrored by `qa-broker` in the new-project flow, including free answer and price-list filename. No composer, confirm, delete or paid action. Owner continues locally; legacy conversations stay owner-only with the device line. Prepared SDK evidence is excluded even during an interrupted turn. Identity and Firestore are mocked; real rules compile/simulations and live-source equality are recorded in Parts 1/4. |
| Unavailable public stock | Actual board, filters, four counts, no strike/public price, available-only minimum of $120,000 / 60 m² despite cheaper/smaller unreleased rows; wholly unreleased stock gives zero headline and neutral plan/selection copy. Editor, workbook review, assistant preview and guide counts passed. Compatibility and public/VIP selection paths pass in the suite. |

Additional free mocked coverage: interrupted/reloaded conversations do not resume inference; deletion removes local history/files while retaining spending; increasing the ceiling requires confirmation and makes no model call; VIP uploads use authenticated delivery; unused images do not enter the proposal. All unexpected external browser requests are refused. Public-file relays are the only real browser-test network exception; no paid SDK implementation is injected.

Actual final real-service outputs:

~~~text
Drive: CINEMA CITY BY NEXT
Google requests: 16; listed files: 96
Brochure. Cinema City by NEXT.pdf: 89708766 bytes; disabled (80 MiB original cap)
Selected/downloaded/prepared: Cinema City Price List.pdf
Final assistant UI QA passed: real Drive attachment; mocked model/writers; new/edit/free answer/open picture confirm/delete/ceiling/VIP paths; guide's four status counts; zero paid calls or live writes.

showfiles realOriginals: true
listRequests: 1; downloads: 10; preselected: 10
№406: 1VHuay3U.jpg
№801: 1V6wysKv.jpg
№802: 1VHFQg38.jpg
№807: 1VHaQcKE.jpg
№808: 1VMFPjKo.jpg
№809: 1VMFay3R.jpg
№810: 1VMFQxKr.jpg
№812: 1VD6ysKN.jpg
№813: 1VlaPjKk.jpg
№815: 1VMFwQKd.jpg
paidCalls: 0; liveWrites: 0
~~~

Final gates, all exit 0:

~~~text
npm run build: passed
[static-projects] 127 assets checked; no repo project names or slugs found.
npm run lint: no errors or warnings
npm test: 494 tests, 99 suites, 494 pass, 0 fail, 0 skipped
actual applyEdit picture-preservation regression: passed
whole assistant / second-account / mock links / real links / status browser checks: passed
paid inference calls: 0; live project/board/draft writes: 0; real uploads: 0
~~~

Tool/system schemas are unchanged since Part 4's real free acceptance (14 tools, 9,090 input tokens), so no additional schema count is needed. Rules/indexes are unchanged; Part 4's real deployed-source comparison remains valid. The temporary status route is removed and absent from the final build. No push or deployment.

Files: `components/admin/project-editor.tsx`, `tests/assistant-questions.test.ts`, `scripts/qa-assistant-{final,office-final,developer-links-final}.mjs`, and the configurable evidence prefix in `scripts/qa-unavailable.mjs`. Reproducible evidence under `artifacts/qa/`: `founder-final-browser-result.json`, `founder-final-office-{fixture,browser}.json`, `founder-final-showfiles-{browser,real-browser}.json`, `founder-final-status-browser.json`, console outputs and `founder-final-{build,lint,test}-verified.txt`.

54 screenshots cover 390/1440 px, with no horizontal overflow or browser errors. Core requested flows were visually inspected: `founder-final-{drive-picker,new-preview,edit-preview,open-picture-question,guide-counts}-{390,1440}.png`; shared history `founder-final-office-{list,read-only,legacy,owner}-{390,1440}.png`; links `founder-final-showfiles-{picker,attachments}-{390,1440}.png` and `founder-final-showfiles-real-browser-{picker,attachments}-{390,1440}.png`; status `founder-final-status-{board,filter,plans,selection,editor,import,assistant}-{390,1440}.png`. Extra assistant screenshots cover empty/files/working/type pictures/blockers/delete/ceiling.

**What requires a paid call and was not run:** real interpretation/completeness of the Drive PDF or showfiles drawings, the model's choice of proposal tools/questions/statuses, and actual picture-cut/check verdict quality. Count-token acceptance validates the request/schema shape, not those judgments. Paid usage/cache settlement and real reading-service staging/upload responses were exercised with mocks only. Live publication/apply was intentionally not performed under the no-live-writes instruction. A real second-account login was not exercised; distinct mock identities and real Rules API simulations cover that authorization boundary. No remaining failure in the checked free flows; paid reading quality remains unverified.
