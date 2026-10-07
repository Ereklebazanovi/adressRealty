# Assistant stage 2e report

Updated 2026-10-08 after the user's approval of **one fresh attempt on 25cde2c, within $0.70 cumulative including the earlier $0.210609**. **The paid smoke passed:** page 1 alone produced cuts 401, 402 and 403; the standalone check returned **401 recut, 402 ok, 403 ok**. Code completed one recut of 401, never checked it again, and left all drawing numbers unconfirmed. Fresh usage cost recorded by the production ledger is **$0.109121**, cumulative **$0.319730**. The 3,600-token check allowance came from the committed production fix; no production setting was changed during this attempt. Full actual receipts, verdicts and before/after images are below. Previous failed attempts and all real checks 1-3/UI proofs are retained. All temporary uploads were cleaned up. Nothing was pushed or deployed.

## What changed

An office turn's completed cuts trigger one durable, counted **standalone** picture check. It includes only the owner-manifest visual page parts behind those cuts, deduplicated by Files API file id, per-cut source/target/box metadata and exact registered Cloudinary originals as server-fetched JPEG derivatives with a maximum 768 px long edge. It sends no conversation, earlier thinking, unrelated pages or proposal tools. A short dedicated system contains PICTURE_CRITERIA and Georgian reason/copy rules; review_picture_cuts is the only tool. Adaptive thinking uses low effort. Production commit 25cde2c now reserves **3,000 output tokens plus 200 per cut, capped at 10,000** (three cuts: 3,600; 35 cuts: 10,000). Adaptive thinking uses that same allowance; the earlier 1,024-token floor failed in the historical smoke below.

The $0.50 cap includes fresh input at the existing $4/M rate, the usual 15% count buffer and the full output allowance at $20/M. No cache directives are sent, so the reservation does not include a 1-hour cache write or reuse the chat's cache. Success, known failure and unknown usage preserve the ordinary chat's cache metadata and its original age. The check must also fit the conversation ceiling, 25-call limit and shared 30-call/hour limit. The manifest consumes the attempt before fetching/counting, so another tab cannot start it twice. Failed checks are not automatically retried; the office can request one manual attempt. Interrupted usage retains its reserved upper bound.

The strict review tool accepts exactly one verdict per cut: ok, recut, remove or doubtful. Code locks recuts to the original source/page, purpose and target, sets replace_image to the checked original, and tracks the replacement lineage. A check may recut a picture once per conversation. Recuts count toward the 200 total and their own 40-cut turn; they are never automatically checked again. Numbered replacements reset their separate office confirmation. Removal uses the existing proposal parser and leaves assets tracked for cleanup. Verdicts and reasons stay in assistantCuts, never in spending records. Private derivative pixels/signatures do not enter browser checkpoints or durable history.

The preview opens its picture grid after cuts: three columns at 1440 px and two at 390 px, Georgian captions and all four status chips, large contain previews, before/after replacements, bad-picture reason chips, a composed office message for an ordinary recut turn, free removal and bulk number confirmation. Bulk confirmation excludes bad, doubtful and unchecked pictures and preserves an individual record for every drawing. Individual confirmation remains available.

Padding now applies **only to drawings** (4% of the page per side, clamped). Photo and plan-picture cuts use the model's exact box. Both cut and review instructions require the entire apartment at the end of a horizontal leader line, its printed label and the line. Navy presentation frames, neighbouring photo slivers and partial type titles request recut. Tests exercise exact photo/plan geometry and bounded drawing canvases. AGENTS.md records these decisions and the bounded check exception.

The retry button uses a direct event handler and data-turn-key, avoiding a ref-dependent function call during render. The React mouse-event type is aliased so native document listeners keep their DOM type.

## Upstream integration

Ran git stash -u, git pull --ff-only and git stash pop. The five upstream commits through 7890df1 merged without conflicts. Route failure logging, Cinema City motion files, the unordered panel query and anchor language switching remain. The 98f27f7 applyEdit implementation uses one conditional REST commit, **no REST beginTransaction**. The shared mock now explicitly refuses REST transactions too.

## Real check 1: unchanged standalone Cinema City input

Command:

`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./tests/loader/register.mjs artifacts/qa/check-tool-schemas.mjs`

The rewritten reusable script builds the production standalone request. It renders 30 distinct drawing crops from the real two-page price-list PDF with production drawing padding, and uses five existing clean type photos from presentation page 15. All 35 JPEGs have a long edge of at most 768 px. Source ids, page bindings and cut metadata represent those three pages; local fixture boxes are representative, not a paid quality evaluation of the live 35 registered assets. Production still fetches the exact registered derivatives through the unchanged server asset verifier.

The real count endpoint still refuses Files API sources. The production SDK counter replaces the three page parts with placeholders and adds 6,000 tokens per part, as the turn path already does. The real count of the complete dedicated system, one review tool, metadata and all 35 inline JPEGs is 26,004; the conservative page allowance adds 18,000, giving 44,004 reserved input tokens. There are no thinking blocks to drop. No Files API uploads, private history or paid inference occurred in this free check. count_tokens omits max_tokens/output_config because that endpoint does not accept them. The original constructed inference request asserted adaptive thinking, low effort and 5,250 max_tokens; 25cde2c changes only the allowance to 10,000 for 35 cuts, leaving that counted input unchanged. The current estimate below applies the new full allowance to the same real input count. Checks 1-3 were not rerun as part of the latest paid attempt; their captured real outputs remain here, and its actual three-image check was independently counted before inference.

Full original real output from 794aace, before the allowance fix (retained verbatim):

```text
ordinary tool schemas accepted: 14; real input tokens 6813
standalone picture-check accepted by real count_tokens: one user message; review_picture_cuts only; adaptive thinking; low effort; no cache controls/history/earlier thinking
source page parts: 3, deduplicated: price list pages 1 + 2; presentation page 15; same owner-page Files API shape
real JPEGs: 35 distinct (30 local PDF drawing crops + 5 existing clean type photos); max long edge 768 px; total 1569653 bytes
real API input tokens (Files placeholders): 26004; conservative file allowance 3 x 6000 = 18000; reserved input tokens: 44004; earlier thinking blocks: 0
output allowance: 5250 tokens (35 x 150); maximum output cost $0.105000
warm chat cache: standalone cached tokens 0; buffered fresh input $0.202420; maximum reservation $0.307420; ACCEPTED under $0.50
cold chat cache: standalone cached tokens 0; buffered fresh input $0.202420; maximum reservation $0.307420; ACCEPTED under $0.50
over-cap policy: refuse the whole check before inference; no split, automatic retry or cap increase
(b) not rerun: appendCheckResult and ordinary requestFor are unchanged; preserved real acceptance output in stage-2e-check-1.txt and the report
paid inference calls: 0; Files API uploads: 0; conversation/earlier thinking blocks transmitted: 0
```

### Current estimate and over-cap behaviour

This is the production reservation after **25cde2c**, not an invoice. The real input count is unchanged; the full output allowance is now 10,000 instead of 5,250. Warm and cold **chat** cache states have identical standalone estimates:

| Chat cache | Reserved input tokens | Buffered fresh input | Full 10,000-token output | Maximum reservation | Result |
| --- | ---: | ---: | ---: | ---: | --- |
| Warm | 44,004 | $0.202420 | $0.200000 | **$0.402420** | Fits $0.50 |
| Cold | 44,004 | $0.202420 | $0.200000 | **$0.402420** | Fits $0.50 |

**Chosen large-package policy: refuse, without splitting.** If the whole check's buffered input plus its full verdict output would exceed $0.50 or the remaining conversation budget, it makes no inference claim/call. It also refuses at the conversation/hourly call limits. The office sees:

> სურათების შემოწმება ხარჯის ან წაკითხვების ზღვარში ვერ ეტევა. სურათები შეუმოწმებელია.

Pictures remain შეუმოწმებელი. The durable automatic attempt has been consumed; the existing single manual attempt has the same count and limits, and there is no automatic retry. Free removal, individual number confirmation and normal office recut messages remain available.

appendCheckResult, check-history.ts and ordinary requestFor are unchanged. The check still appends its code-owned summary plus synthetic recut tool_use/tool_results to the local conversation. The user requested re-running (b) only if that shape changed, so its prior real successful output is preserved below and (b) was not rerun. No further private history or thinking was transmitted. The redesign is the user's explicitly requested replacement of Part 1's continuation approach; the spending caps, rules and drawing-confirmation policy were not relaxed.

## Historical check 1: schemas and both continuation histories (78d283b)

Historical command used (the script has since been rewritten for the standalone request):

`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./tests/loader/register.mjs artifacts/qa/check-tool-schemas.mjs`

The first attempted fixture used a fabricated thinking signature and was refused with HTTP 400: messages.1.content.0: Invalid signature in thinking block. The successful free run used a genuine signed block returned during the earlier Cinema City run, recovered from a local copy of this project's browser database without navigating the live app or starting inference. Private history and fixture material are not committed. Both requested histories were accepted with the production drop_block binding; appendCheckResult required no history-shape change.

The numbers labelled reserved input tokens include the real API count plus the existing conservative 6,000-token allowance per Files API part and 2,000 per dropped thinking block. Request (a) had 35 actual local JPEGs, reduced to 768 px, with realistic cut metadata and tool results. Request (b) used the production appendCheckResult synthetic assistant text + recut tool_use (no thinking), its tool_result and the next office message. No Files API source was sent to count_tokens and no paid inference occurred.

Full successful output (the illustrative warm-prefix estimate in this original output is corrected below):

```text
tools accepted: 14 input tokens 6813
(a) picture-check history accepted: office -> assistant thinking + 35 cut_page_picture -> user 35 tool_results -> check with 35 real inline JPEGs; drop_block binding; reserved input tokens 181933
(b) NEXT office history accepted: appendCheckResult synthetic assistant text + recut tool_use (no thinking) -> user tool_result -> office message; drop_block binding; reserved input tokens 160056
Cinema City estimate fixture: two PDFs, 2 + 21 staged visual pages, 30 drawings + 5 plan pictures; 35 representative real 768-edge drawing JPEGs (36309 bytes each), not a paid invoice.
warm cache (previous office prefix): cached tokens 146936; buffered input/cache-write estimate $0.351364; output allowance 7431; maximum reservation $0.499984; accepted under $0.50.
cold cache: buffered input/cache-write estimate $1.673784; plus minimum 1024 output tokens $0.020480 = $1.694264; REFUSED before inference by $0.50 cap.
paid inference calls: 0
```

That earlier continuation script required an explicitly approved previously returned thinking fixture. The new standalone script has no thinking-file or history dependency. Automatic approval review subsequently rejected transmitting the full saved private history and then re-sending its thinking block. Those extra reruns did not occur. The successful API outputs above were already captured; the corrected cost arithmetic below uses only token counts and no further external call.

## Historical continuation estimate (superseded)

The following explains the rejected design in 78d283b. It is retained as evidence and does not describe the current standalone implementation. The current estimate after 25cde2c is $0.402420 in both cache states, above. This was a conservative continuation reservation estimate, **not an actual invoice**. The synthetic shape uses the real two PDFs (2 price-list pages and 21 presentation pages), 35 cut tools/results and 35 representative uploaded-size JPEGs. It conservatively represents all 23 PDF pages as Files API parts; the saved conversation had 22. Cut pixels are representative repeated local crops rather than all 35 production assets. The Files API allowance deliberately exceeds many pages' actual token usage. Actual charges still come from response usage.

The original output's warm illustration assumed the entire counted prefix (146,936 tokens) had been reported cached. The preceding real call that produced the initial 35 cuts instead reported **74,324 cache-read + 2,901 cache-write = 77,225 cached tokens**. The corrected warm case assumes that prefix has been warmed under the current system/tools, with its hash matching and age below 55 minutes. A deploy that changes the tools or system invalidates that assumption and reserves the cold case.

```text
Corrected Cinema City estimate: real counted synthetic 35-image request 181933 reserved input tokens; recorded prior cache usage 74324 + 2901 = 77225 tokens.
warm: buffered input/cache-write upper estimate $0.978765; with minimum 1024 output tokens $0.999245; with full 16000 output tokens $1.298765; REFUSED by $0.50 cap before inference.
cold: buffered input/cache-write upper estimate $1.673784; with minimum 1024 output tokens $1.694264; with full 16000 output tokens $1.993784; REFUSED by $0.50 cap before inference.
The earlier counted-prefix warm illustration assumed 146936 cached tokens; it is superseded by this recorded-cache estimate. No new API or paid inference calls.
```

| Case | Buffered input/cache-write estimate | With minimum 1,024 output tokens | With full 16,000 output tokens | Result |
| --- | ---: | ---: | ---: | --- |
| Warm, 77,225 reported cached tokens | $0.978765 | $0.999245 | $1.298765 | Refused |
| Cold | $1.673784 | $1.694264 | $1.993784 | Refused |

Both historical continuation estimates exceeded $0.50. The standalone redesign makes Cinema City fit without raising the cap. The refusal line remains the same for packages that still do not fit:

> სურათების შემოწმება ხარჯის ან წაკითხვების ზღვარში ვერ ეტევა. სურათები შეუმოწმებელია.

The picture chips remain **შეუმოწმებელი**. No inference claim/call or model charge starts. The office may use the single manual check button, with the same count, limits and cap; the button does not promise the package will fit. Free removal, individual number confirmation and an ordinary office recut message remain available. No cap, rules or confirmation-policy deviation was made to force a large package through.

## Real check 2: Rules API compile and exact writes

Command:

`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./tests/loader/register.mjs artifacts/qa/rules-test.mjs`

Re-run after the standalone reservation change: compile and all 113 simulations passed. The script uses the existing owner OAuth helper without printing tokens. It captures production store REST commits in the isolated fixture, including their prior documents and request-time transforms, then submits each exact write to the real Rules :test endpoint. It covers initial/checkpoint registration, cut tickets/completions, check start, spending claim/settlement, all verdicts and recut completion, bulk confirmation, free removal, cleanup, cap refusal, failure and the manual attempt. Every simulated owner is an admin; another admin broker is denied. Stale draft updatedAt values are separately denied. No live document or rules release is written.

```text
Rules API compile: {}
1.1 projectDrafts create broker ALLOW: SUCCESS
1.1 projectDrafts create other-broker DENY: SUCCESS
1.1 projectDrafts stale updatedAt DENY: SUCCESS
2.1 assistantUsage create broker ALLOW: SUCCESS
2.1 assistantUsage create other-broker DENY: SUCCESS
3.1 assistantFiles create broker ALLOW: SUCCESS
3.1 assistantFiles create other-broker DENY: SUCCESS
4.1 assistantUsage update broker ALLOW: SUCCESS
4.1 assistantUsage update other-broker DENY: SUCCESS
4.2 aiImportUsage create broker ALLOW: SUCCESS
4.2 aiImportUsage create other-broker DENY: SUCCESS
4.3 assistantUsage create broker ALLOW: SUCCESS
4.3 assistantUsage create other-broker DENY: SUCCESS
5.1 assistantUsage update broker ALLOW: SUCCESS
5.1 assistantUsage update other-broker DENY: SUCCESS
5.2 assistantCuts create broker ALLOW: SUCCESS
5.2 assistantCuts create other-broker DENY: SUCCESS
5.3 projectDrafts update broker ALLOW: SUCCESS
5.3 projectDrafts update other-broker DENY: SUCCESS
5.3 projectDrafts stale updatedAt DENY: SUCCESS
6.1 assistantCuts update broker ALLOW: SUCCESS
6.1 assistantCuts update other-broker DENY: SUCCESS
7.1 assistantUsage update broker ALLOW: SUCCESS
7.1 assistantUsage update other-broker DENY: SUCCESS
7.2 assistantCuts update broker ALLOW: SUCCESS
7.2 assistantCuts update other-broker DENY: SUCCESS
7.3 projectDrafts update broker ALLOW: SUCCESS
7.3 projectDrafts update other-broker DENY: SUCCESS
7.3 projectDrafts stale updatedAt DENY: SUCCESS
8.1 assistantCuts update broker ALLOW: SUCCESS
8.1 assistantCuts update other-broker DENY: SUCCESS
9.1 assistantUsage update broker ALLOW: SUCCESS
9.1 assistantUsage update other-broker DENY: SUCCESS
9.2 assistantCuts update broker ALLOW: SUCCESS
9.2 assistantCuts update other-broker DENY: SUCCESS
9.3 projectDrafts update broker ALLOW: SUCCESS
9.3 projectDrafts update other-broker DENY: SUCCESS
9.3 projectDrafts stale updatedAt DENY: SUCCESS
10.1 assistantCuts update broker ALLOW: SUCCESS
10.1 assistantCuts update other-broker DENY: SUCCESS
11.1 assistantUsage update broker ALLOW: SUCCESS
11.1 assistantUsage update other-broker DENY: SUCCESS
11.2 assistantCuts update broker ALLOW: SUCCESS
11.2 assistantCuts update other-broker DENY: SUCCESS
11.3 projectDrafts update broker ALLOW: SUCCESS
11.3 projectDrafts update other-broker DENY: SUCCESS
11.3 projectDrafts stale updatedAt DENY: SUCCESS
12.1 assistantCuts update broker ALLOW: SUCCESS
12.1 assistantCuts update other-broker DENY: SUCCESS
13.1 assistantUsage update broker ALLOW: SUCCESS
13.1 assistantUsage update other-broker DENY: SUCCESS
13.2 assistantCuts update broker ALLOW: SUCCESS
13.2 assistantCuts update other-broker DENY: SUCCESS
13.3 projectDrafts update broker ALLOW: SUCCESS
13.3 projectDrafts update other-broker DENY: SUCCESS
13.3 projectDrafts stale updatedAt DENY: SUCCESS
14.1 assistantCuts update broker ALLOW: SUCCESS
14.1 assistantCuts update other-broker DENY: SUCCESS
14.2 projectDrafts update broker ALLOW: SUCCESS
14.2 projectDrafts update other-broker DENY: SUCCESS
14.2 projectDrafts stale updatedAt DENY: SUCCESS
15.1 assistantUsage update broker ALLOW: SUCCESS
15.1 assistantUsage update other-broker DENY: SUCCESS
15.2 aiImportUsage update broker ALLOW: SUCCESS
15.2 aiImportUsage update other-broker DENY: SUCCESS
15.3 assistantUsage create broker ALLOW: SUCCESS
15.3 assistantUsage create other-broker DENY: SUCCESS
16.1 assistantUsage update broker ALLOW: SUCCESS
16.1 assistantUsage update other-broker DENY: SUCCESS
16.2 assistantCuts update broker ALLOW: SUCCESS
16.2 assistantCuts update other-broker DENY: SUCCESS
16.3 projectDrafts update broker ALLOW: SUCCESS
16.3 projectDrafts update other-broker DENY: SUCCESS
16.3 projectDrafts stale updatedAt DENY: SUCCESS
17.1 assistantCuts update broker ALLOW: SUCCESS
17.1 assistantCuts update other-broker DENY: SUCCESS
18.1 assistantUsage update broker ALLOW: SUCCESS
18.1 assistantUsage update other-broker DENY: SUCCESS
18.2 assistantCuts update broker ALLOW: SUCCESS
18.2 assistantCuts update other-broker DENY: SUCCESS
18.3 projectDrafts update broker ALLOW: SUCCESS
18.3 projectDrafts update other-broker DENY: SUCCESS
18.3 projectDrafts stale updatedAt DENY: SUCCESS
19.1 projectDrafts update broker ALLOW: SUCCESS
19.1 projectDrafts update other-broker DENY: SUCCESS
19.1 projectDrafts stale updatedAt DENY: SUCCESS
20.1 projectDrafts update broker ALLOW: SUCCESS
20.1 projectDrafts update other-broker DENY: SUCCESS
20.1 projectDrafts stale updatedAt DENY: SUCCESS
21.1 assistantCuts update broker ALLOW: SUCCESS
21.1 assistantCuts update other-broker DENY: SUCCESS
22.1 assistantCuts update broker ALLOW: SUCCESS
22.1 assistantCuts update other-broker DENY: SUCCESS
22.2 projectDrafts update broker ALLOW: SUCCESS
22.2 projectDrafts update other-broker DENY: SUCCESS
22.2 projectDrafts stale updatedAt DENY: SUCCESS
23.1 assistantCuts update broker ALLOW: SUCCESS
23.1 assistantCuts update other-broker DENY: SUCCESS
24.1 assistantCuts update broker ALLOW: SUCCESS
24.1 assistantCuts update other-broker DENY: SUCCESS
24.2 projectDrafts update broker ALLOW: SUCCESS
24.2 projectDrafts update other-broker DENY: SUCCESS
24.2 projectDrafts stale updatedAt DENY: SUCCESS
25.1 assistantUsage update broker ALLOW: SUCCESS
25.1 assistantUsage update other-broker DENY: SUCCESS
25.2 aiImportUsage update broker ALLOW: SUCCESS
25.2 aiImportUsage update other-broker DENY: SUCCESS
25.3 assistantUsage create broker ALLOW: SUCCESS
25.3 assistantUsage create other-broker DENY: SUCCESS
26.1 assistantUsage update broker ALLOW: SUCCESS
26.1 assistantUsage update other-broker DENY: SUCCESS
27.1 assistantCuts update broker ALLOW: SUCCESS
27.1 assistantCuts update other-broker DENY: SUCCESS
Rules simulations passed: 113; exact captured REST payloads; owner ALLOW, other broker DENY; no live writes or deployment.
```

**Rules change requiring publication:** assistantCuts/{uid}/conversations/{id} adds the optional top-level **checks** key, constrained to a list of at most 200 entries. Existing ownership, seals and cut caps remain. No composite index is added. The local rules copy does not activate this allowance. Publish before enabling stage 2e:

`firebase deploy --only firestore:rules,firestore:indexes`

This command was not run. Until rules are published, the new manifest writes will be refused.

## Real check 3: Cloudinary public and authenticated paths

Command:

`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./tests/loader/register.mjs artifacts/qa/cut-upload-check.mjs`

The following real output was captured for 78d283b. The redesign does not modify cut-assets.ts, its upload/verification/fetch paths or VIP signing, so check 3 was not rerun. Each path uploads one tiny signed non-overwriting JPEG, verifies the receipt, finds the exact original, fetches the fixed signed server review derivative, refuses a substituted original URL, deletes the asset and confirms it is gone. Authenticated unsigned delivery fails as expected.

```text
upload: upload 200; receipt verified; exact original found; unsigned original 200; review derivative 16x8 JPEG 285 bytes; substituted URL refused
upload: test original and derivatives deleted; find returned null
authenticated: upload 200; receipt verified; exact original found; unsigned original 401; review derivative 16x8 JPEG 285 bytes; substituted URL refused
authenticated: test original and derivatives deleted; find returned null
Review credit estimate: 2 new derivatives = 0.002 transformation credits; 570 delivered derivative bytes, plus tiny temporary storage. No paid inference.
```

Basic image transformations consume one transformation per new derivative: this test made two (0.002 transformation credits). A first check of 35 different originals would create at most 35 such derivatives (0.035 transformation credits), plus delivery bandwidth and derived storage. Repeated delivery of the same cached derivative does not create another transformation. The new standalone 35-image fixture is 1.57 MB of JPEG payload; production bandwidth varies by picture. These are Cloudinary credits, not additional Anthropic dollar charges. See [Cloudinary billing and plans](https://cloudinary.com/documentation/billing_and_plans).

## Local and browser proof

Free 401 demonstration: production geometry renders page 1 of Cinema City Price List.pdf. The deliberately bad box x=.371, y=.452, width=.110, height=.065 reproduces the label-side half-cut. A mocked recut supplies x=.371, y=.367, width=.190, height=.170 on the same page; drawing-only 4% padding protects the complete apartment/label/leader line. The browser fixture applies that replacement and leaves fresh number confirmation required. No inference or real upload is used in this proof.

```text
Free local 401 proof: before/after rendered from page 1 with production 4% padding. No upload or model call.
```

Before:

![401 before: label and incomplete apartment](../../artifacts/qa/assistant-2e-401-before.jpg)

After:

![401 after: complete apartment, printed label and horizontal leader line](../../artifacts/qa/assistant-2e-401-after.jpg)

The retained 78d283b screenshots and browser run below cover the unchanged UI, recut completion and number confirmation. New production-store tests cover the standalone request and cache settlement. In that browser proof, the compiled production UI runs with actual local PDF preparation/rendering, production stores and mocked model results. Every external request is intercepted; unexpected traffic fails. Status verdicts are intentionally injected and are not a paid visual-quality evaluation. The run checks one automatic check per cut turn, recuts never rechecked, explicit normal-turn feedback, no paid call on reload, doubtful/unchecked bulk exclusions, separate drawing confirmations, free removal, VIP authenticated previews and no horizontal overflow. The desktop grid has three columns; the mobile grid has two.

```text
Stage 2e browser proof passed: {"calls":3,"checks":3,"uploads":11,"screenshots":17,"errors":[]}
```

| Proof | Desktop | Phone |
| --- | --- | --- |
| grid | [1440 px](../../artifacts/qa/assistant-2e-grid-1440.png) | [390 px](../../artifacts/qa/assistant-2e-grid-390.png) |
| grid-lower | [1440 px](../../artifacts/qa/assistant-2e-grid-lower-1440.png) | [390 px](../../artifacts/qa/assistant-2e-grid-lower-390.png) |
| bad | [1440 px](../../artifacts/qa/assistant-2e-bad-1440.png) | [390 px](../../artifacts/qa/assistant-2e-bad-390.png) |
| composed | [1440 px](../../artifacts/qa/assistant-2e-composed-1440.png) | [390 px](../../artifacts/qa/assistant-2e-composed-390.png) |
| chat-message | [1440 px](../../artifacts/qa/assistant-2e-chat-message-1440.png) | [390 px](../../artifacts/qa/assistant-2e-chat-message-390.png) |
| bulk | [1440 px](../../artifacts/qa/assistant-2e-bulk-1440.png) | [390 px](../../artifacts/qa/assistant-2e-bulk-390.png) |
| confirmed | [1440 px](../../artifacts/qa/assistant-2e-confirmed-1440.png) | [390 px](../../artifacts/qa/assistant-2e-confirmed-390.png) |
| vip | [1440 px](../../artifacts/qa/assistant-2e-vip-1440.png) | [390 px](../../artifacts/qa/assistant-2e-vip-390.png) |

[Large contain VIP drawing](../../artifacts/qa/assistant-2e-large-1440.png). [Machine-readable browser result](../../artifacts/qa/assistant-2e-browser-result.json).

## Repository gates

Re-run against production commit 25cde2c after the smoke harness update; no application code was changed in this run:

- npm run build: exit 0, compiled and TypeScript passed; 101 static pages generated; static-projects scanned 127 assets with no repository project names/slugs in client assets. The final build allowed normal read-only network fetches. The existing missing read-only VIP account fallback and MODULE_TYPELESS_PACKAGE_JSON notice remain; no build error.
- npm run lint: exit 0, no findings.
- npm test: exit 0. Expected failure-path logs are exercised by the tests.
- git diff --check: no whitespace errors.

```text
ℹ tests 458
ℹ suites 95
ℹ pass 458
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 18917.7027
```

Mocks now enforce request-time updatedAt, reordered maps, no REST transaction under a Firebase ID token, no top-level tool-schema alternatives and no Files API sources in token-count requests. The production applyEdit path from upstream remains unchanged.

## Paid smoke on 25cde2c: passed within the $0.70 cumulative cap

The user approved **one fresh attempt**, keeping the $0.70 cumulative ceiling and including **$0.210609 already spent**. HEAD and origin/main were already 25cde2c, so no pull or merge was needed. That commit sets the check allowance to 3,000 + 200 per cut, capped at 10,000. The runner now asserts the production helper returns 3,600 for this fixture and uses it unchanged. Earlier receipts, attempt flags and private checkpoints remain separate; the new files use the 25cde2c suffix. There was one execution, no failed-call retry, no manual check and no follow-up office turn.

Command:

`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./tests/loader/register.mjs artifacts/qa/stage-2e-paid-smoke.mjs --execute-approved-25cde2c`

The fixture remains **page 1 of Cinema City Price List.pdf alone**, requesting drawings **401, 402 and 403** with their complete apartment, printed label and leader line. Cutting uses the exact production request: Opus 5.5, all 14 tools, adaptive/medium thinking, **16,000 max_tokens** and normal 1-hour cache controls. The first response requested get_draft; its normal tool continuation produced three cut_page_picture calls. Production geometry rendered the chosen JPEGs with drawing-only 4% padding; signed Cloudinary upload receipts were verified/applied by the production cut store. The standalone check used only their one visual Files API page, per-cut metadata and the exact registered server-fetched 768 px JPEG derivatives, review_picture_cuts only, adaptive/low thinking, **3,600 max_tokens** and no cache directives. Every counted request was asserted equal to the inference request. Firestore writes use the strict isolated broker fixture; Files API, counting, generation, signed uploads, derivative fetches and asset cleanup are real.

### Cumulative budget enforcement

The remaining balance at the start was $0.489391. The runner now follows the production sequence: count and fully reserve **the next request**, settle its actual receipt, then count the continuation/check against the actual remaining cumulative balance. It includes the earlier $0.210609 at every guard and conservatively prices fresh cutting input as a possible 1-hour write. It neither reduces output nor assumes a warm prefix without reported matching cache metadata. The earlier harness also reserved a future check's allowance before cutting; that extra QA headroom is no longer held simultaneously. Both full first-call/check allowances together would have totalled $0.784993, as disclosed in the actual output. Completion was conditional on earlier actual usage leaving room for the check; if its full next reservation had not fitted, it would have stopped without sending or retrying it. This changes the QA sequencing, not production pricing, request settings, the $0.70 cumulative ceiling or the $0.50 check cap.

| Before request | Cumulative actual already spent | Full next-call upper bound | Projected cumulative maximum | Fits $0.70 |
| --- | ---: | ---: | ---: | --- |
| Initial cut turn | $0.210609 | $0.458968 | $0.669577 | Yes |
| Normal tool continuation | $0.235143 | $0.384579 | $0.619722 | Yes |
| Standalone check | $0.275914 | $0.115284 | $0.391198 | Yes |

The regression test verifies this actual-budget sequencing: a next cutting reservation fits with the previous receipts, while a subsequent check is refused if a prior cutting call spends its full upper bound. It also covers an exact-cap boundary and one microUSD over it. No production spending policy, Firestore rule or drawing-confirmation rule was changed.

### Full actual output

```text
Approved one fresh attempt on production 25cde2c: cumulative cap $0.70 including prior actual $0.210609; settings unchanged. Page 1 alone; drawings 401, 402, 403.
Count and fully reserve each next paid request against prior + fresh actual usage; settle before counting any continuation/check. Any failure stops without retry.
Preflight: cutting upper bound including possible 1-hour writes $0.458968; representative three-picture check with 3600 output tokens $0.115416; prior + first-call upper bound $0.669577 <= $0.70.
Both full allowances together would total $0.784993; the check can run only if earlier actual usage leaves room for its full newly counted reservation.
One page staged through the real Files API (24-hour expiry).
cut count: input 15105; output allowance 16000; production reservation $0.389484; smoke upper bound $0.458968; cumulative actual so far $0.210609.
cut: sending unchanged production request (paid call 1).
cut usage: {"input_tokens":4,"cache_creation_input_tokens":2563,"cache_read_input_tokens":8768,"cache_creation":{"ephemeral_5m_input_tokens":0,"ephemeral_1h_input_tokens":2563},"output_tokens":113,"service_tier":"standard","inference_geo":"global","output_tokens_details":{"thinking_tokens":85}}; actual cost $0.024534; stop tool_use.
Normal proposal-tool continuation requested; it will be freshly counted against the same total cap.
cut count: input 18104; output allowance 16000; production reservation $0.353423; smoke upper bound $0.384579; cumulative actual so far $0.235143.
cut: sending unchanged production request (paid call 2).
cut usage: {"input_tokens":2,"cache_creation_input_tokens":1087,"cache_read_input_tokens":11331,"cache_creation":{"ephemeral_5m_input_tokens":0,"ephemeral_1h_input_tokens":1087},"output_tokens":1490,"service_tier":"standard","inference_geo":"global","output_tokens_details":{"thinking_tokens":700}}; actual cost $0.040771; stop tool_use.
401: original cut rendered/uploaded/verified/applied; number confirmation remains false.
402: original cut rendered/uploaded/verified/applied; number confirmation remains false.
403: original cut rendered/uploaded/verified/applied; number confirmation remains false.
check count: input 9409; output allowance 3600; production reservation $0.115284; smoke upper bound $0.115284; cumulative actual so far $0.275914.
check: sending unchanged production request (paid call 3).
check usage: {"input_tokens":5639,"cache_creation_input_tokens":0,"cache_read_input_tokens":0,"cache_creation":{"ephemeral_5m_input_tokens":0,"ephemeral_1h_input_tokens":0},"output_tokens":1063,"service_tier":"standard","inference_geo":"global","output_tokens_details":{"thinking_tokens":583}}; actual cost $0.043816; stop tool_use.
Verdict 401: recut; ბინა 401-ის ზედა ნაწილი, საძინებელი, ჭრილში ბოლომდე არ ჩანს. ჩარჩო ზემოთ უნდა გაფართოვდეს.
Verdict 402: ok; ბინა 402 მთლიანად ჩანს, ნომერიც და მიმთითებელი ხაზიც.
Verdict 403: ok; ბინა 403 მთლიანად ჩანს, ნომერიც და მიმთითებელი ხაზიც.
401: code-owned recut rendered/uploaded/verified/applied; number confirmation remains false.
Smoke passed: 3 fresh real paid calls; fresh actual $0.109121; cumulative actual $0.319730; recuts 1; no recut was checked again.
Cleanup: 4/4 uploaded originals/derivatives deleted; source-file failures 0. No live Firestore writes, publication, deployment or push.
```

[Exact stdout](../../artifacts/qa/stage-2e-paid-smoke-25cde2c.txt) and [sanitized result/usage record](../../artifacts/qa/stage-2e-paid-smoke-25cde2c-result.json). Complete signed checkpoints are private local ignored files and are not committed or printed.

### Usage-derived cost

The same production rates apply: fresh input $4/M, 1-hour cache creation $8/M, cache read $0.20/M and all output, including thinking, $20/M. No 5-minute writes were reported. The ledger rounds each response's actual usage up to one microUSD:

| Response | Fresh input | 1-hour write | Cache read | Output (thinking included) | Cost before microUSD rounding | Recorded actual cost |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| get_draft | 4 | 2,563 | 8,768 | 113 (85 thinking) | $0.0245336 | $0.024534 |
| Three cut_page_picture calls | 2 | 1,087 | 11,331 | 1,490 (700 thinking) | $0.0407702 | $0.040771 |
| Standalone picture check | 5,639 | 0 | 0 | 1,063 (583 thinking) | $0.0438160 | $0.043816 |
| **This attempt, three paid calls** | | | | | **$0.1091198** | **$0.109121** |
| Earlier attempts, four paid calls | | | | | $0.2106084 | $0.210609 |
| **Cumulative, seven paid calls** | | | | | **$0.3197282** | **$0.319730** |

These are actual usage costs, not the $0.115284 check reservation or any other maximum. The production-store fixture's ledger matches this attempt: spent 109,121 microUSD, calls 3, reserved 0. There is no unknown usage or outstanding reservation. The standalone check completed with stop_reason tool_use, using 583 thinking + 480 other output tokens = 1,063 total. The new allowance gave it room to finish the full verdict batch; 1,063 already exceeds the old 1,024 floor.

### Verdicts and the completed recut

| Drawing | Verdict | Exact Georgian reason | Result |
| --- | --- | --- | --- |
| 401 | recut | ბინა 401-ის ზედა ნაწილი, საძინებელი, ჭრილში ბოლომდე არ ჩანს. ჩარჩო ზემოთ უნდა გაფართოვდეს. | One code-owned recut completed |
| 402 | ok | ბინა 402 მთლიანად ჩანს, ნომერიც და მიმთითებელი ხაზიც. | Original retained |
| 403 | ok | ბინა 403 მთლიანად ჩანს, ნომერიც და მიმთითებელი ხაზიც. | Original retained |

The recut stayed on **source page 1**, with the same purpose and target 401 and replace_image bound to the checked original. Its unpadded box changed from **(x 0.37, y 0.41, width 0.195, height 0.135)** to **(x 0.37, y 0.355, width 0.2, height 0.19)**. Code created it from the verdict; browser-equivalent free rendering/upload/verification completed it. There was **one recut and no second check**. No drawing numbers were confirmed; the three current per-drawing records, including the fresh 401 replacement record, are all unconfirmed. No bulk confirmation or publication ran. The actual JPEGs visibly show the bedroom's clipped upper edge before and the complete bedroom/wall after.

Actual paid-smoke 401 before:

![401 before the real check, bedroom upper edge clipped](../../artifacts/qa/stage-2e-smoke-25cde2c-401-original.jpg)

Actual code-owned 401 recut after:

![401 recut, bedroom, printed label and leader line visible](../../artifacts/qa/stage-2e-smoke-25cde2c-401-recut.jpg)

Other actual originals: [402](../../artifacts/qa/stage-2e-smoke-25cde2c-402-original.jpg), [403](../../artifacts/qa/stage-2e-smoke-25cde2c-403-original.jpg). Local images remain for review. All **four** temporary Cloudinary originals (three initial cuts plus the 401 replacement) were deleted and confirmed absent, with derivative invalidation requested. The one Files API page part was deleted successfully. No live Firestore writes, project publication, rules deployment, production-settings change or push occurred. The two standalone-count QA output files already modified before this session were left untouched and outside this commit.

## Historical paid smoke: $0.70 cumulative cap, check truncated (failed)

The user explicitly approved one fresh attempt after 06b5d60, with a **$0.70 cumulative cap including the $0.093844 already spent**, production settings unchanged, and no retry if it stopped for any reason. The runner verifies the previous committed receipt, keeps the old result/attempt flag intact and uses separate 070 result/log/attempt paths. The cumulative guard includes the old receipt plus this attempt's actual usage, the full next-call reservation and check headroom. Its new regression test covers the old receipt, the exact-cap boundary and rejection above it. A private ignored local checkpoint retains complete signed responses and history; neither that file nor any thinking/signature is logged or committed. It has no resume entry point.

Command, executed once:

`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./tests/loader/register.mjs artifacts/qa/stage-2e-paid-smoke.mjs --execute-approved-070`

The one-page fixture, office instruction and production request shape are unchanged: Opus 5.5, 14 cutting-turn tools, adaptive thinking at medium effort, **16,000 max_tokens**, normal 1-hour cache directives. The first response used get_draft and list_projects; its ordinary tool continuation produced exactly three cut_page_picture calls. The browser-equivalent renderer used the production drawing geometry, including 4% padding, and uploaded only the three chosen white-ground JPEGs. Signed receipts were verified and applied through the production store. The check fetched their actual registered 768 px derivatives on the server and sent only that source page, metadata and those images, with review_picture_cuts only, adaptive/low thinking, **1,024 max_tokens** and no cache directives. No output allowance, prompt, cache behaviour, production cap or drawing confirmation was changed to make this run pass. Each inference request was asserted equal to its counted production request.

The fresh cold preflight reservation plus the earlier receipt was $0.652844, below $0.70. The normal continuation correctly retained the raw warm-prefix hash and reserved $0.387219 including possible fresh 1-hour writes. The actual uploaded-image check counted 9,506 reserved input tokens, including the unchanged 6,000-token page allowance, and reserved $0.064208 before inference. Actual cost below comes from response usage, not these reservations. The first cutting response received 8,768 cache-read tokens under ordinary production caching; no cache warming call or special cache setting was used.

Full actual output:

```text
Approved one fresh attempt: cumulative cap $0.70 including prior actual $0.093844; production settings unchanged. Page 1 alone; drawings 401, 402, 403.
Preflight: cutting upper bound including possible 1-hour writes $0.459000; representative three-picture check $0.063952; reserved check headroom $0.100000; prior + combined upper bound $0.652844 <= $0.70.
One page staged through the real Files API (24-hour expiry).
cut count: input 15108; output allowance 16000; production reservation $0.389500; smoke upper bound $0.459000; cumulative actual so far $0.093844.
cut: sending unchanged production request (paid call 1).
cut usage: {"input_tokens":4,"cache_creation_input_tokens":2566,"cache_read_input_tokens":8768,"cache_creation":{"ephemeral_5m_input_tokens":0,"ephemeral_1h_input_tokens":2566},"output_tokens":214,"service_tier":"standard","inference_geo":"global","output_tokens_details":{"thinking_tokens":162}}; actual cost $0.026578; stop tool_use.
Normal proposal-tool continuation requested; it will be freshly counted against the same total cap.
cut count: input 18394; output allowance 16000; production reservation $0.354743; smoke upper bound $0.387219; cumulative actual so far $0.120422.
cut: sending unchanged production request (paid call 2).
cut usage: {"input_tokens":2,"cache_creation_input_tokens":1451,"cache_read_input_tokens":11334,"cache_creation":{"ephemeral_5m_input_tokens":0,"ephemeral_1h_input_tokens":1451},"output_tokens":1644,"service_tier":"standard","inference_geo":"global","output_tokens_details":{"thinking_tokens":845}}; actual cost $0.046763; stop tool_use.
401: original cut rendered/uploaded/verified/applied; number confirmation remains false.
402: original cut rendered/uploaded/verified/applied; number confirmation remains false.
403: original cut rendered/uploaded/verified/applied; number confirmation remains false.
check count: input 9506; output allowance 1024; production reservation $0.064208; smoke upper bound $0.064208; cumulative actual so far $0.167185.
check: sending unchanged production request (paid call 3).
check usage: {"input_tokens":5736,"cache_creation_input_tokens":0,"cache_read_input_tokens":0,"cache_creation":{"ephemeral_5m_input_tokens":0,"ephemeral_1h_input_tokens":0},"output_tokens":1024,"service_tier":"standard","inference_geo":"global","output_tokens_details":{"thinking_tokens":715}}; actual cost $0.043424; stop max_tokens.
Verdict 401: unchecked; სურათების შემოწმების პასუხი სრულად ვერ მივიღეთ. ავტომატურად აღარ გამეორდება.
Verdict 402: unchecked; სურათების შემოწმების პასუხი სრულად ვერ მივიღეთ. ავტომატურად აღარ გამეორდება.
Verdict 403: unchecked; სურათების შემოწმების პასუხი სრულად ვერ მივიღეთ. ავტომატურად აღარ გამეორდება.
Smoke stopped: A failed check is not retried

true !== false
; fresh actual known $0.116765; cumulative actual known $0.210609; fresh paid calls 3; no retry.
Cleanup: 3/3 uploaded originals/derivatives deleted; source-file failures 0. No live Firestore writes, publication, deployment or push.
```

[Exact stdout](../../artifacts/qa/stage-2e-paid-smoke-070.txt) and [sanitized usage/result record](../../artifacts/qa/stage-2e-paid-smoke-070-result.json).

### Actual usage cost and verdicts

The configured production rates are fresh input $4/M, 1-hour cache writes $8/M, cache reads $0.20/M and all output (including thinking) $20/M. No 5-minute writes were reported. The production ledger rounds each response's usage cost up to one microUSD:

| Response | Fresh input | 1-hour write | Cache read | Output (thinking included) | Cost before microUSD rounding | Recorded usage cost |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| get_draft + list_projects | 4 | 2,566 | 8,768 | 214 (162 thinking) | $0.0265776 | $0.026578 |
| Three cut_page_picture calls | 2 | 1,451 | 11,334 | 1,644 (845 thinking) | $0.0467628 | $0.046763 |
| Standalone picture check | 5,736 | 0 | 0 | 1,024 (715 thinking) | $0.0434240 | $0.043424 |
| **Fresh attempt, three paid calls** | | | | | **$0.1167644** | **$0.116765** |
| Earlier paid call | | | | | $0.0938440 | $0.093844 |
| **Cumulative, four paid calls** | | | | | **$0.2106084** | **$0.210609** |

The isolated production-store ledger matches this attempt's receipts exactly: spent 116,765 microUSD, calls 3, reserved 0. There is no unknown usage or outstanding reservation. The earlier receipt is separate from this fresh conversation and is included by the outer cumulative guard.

| Drawing | Accepted verdict | Office state | Recut |
| --- | --- | --- | --- |
| 401 | None: truncated check | შეუმოწმებელი | No |
| 402 | None: truncated check | შეუმოწმებელი | No |
| 403 | None: truncated check | შეუმოწმებელი | No |

The check began a review_picture_cuts tool response but ended with **stop_reason max_tokens**. On this response, adaptive thinking consumed 715 of the 1,024 output tokens, leaving 309 for visible/tool output. The production failure path rejected the entire batch before verdict parsing, so no partial ok/recut/remove/doubtful result was applied or stored. The number-only entries in the sanitized result record identify the unchecked targets; they do not represent accepted verdicts. The office failure line is:

> სურათების შემოწმების პასუხი სრულად ვერ მივიღეთ. ავტომატურად აღარ გამეორდება.

**Recuts: zero. No drawing numbers were confirmed. No retry, manual check, further office message or paid call followed.** The requested stop rule was followed. The 1,024-token minimum was insufficient for this actual three-cut check response, despite fitting the cost cap. Increasing its allowance or altering thinking would change production behaviour/cost; neither was done. This run is evidence of a production output-sizing failure, not a successful quality check. Paid work is stopped, with no request for another attempt.

The actual originals are retained locally for review: [401](../../artifacts/qa/stage-2e-smoke-070-401-original.jpg), [402](../../artifacts/qa/stage-2e-smoke-070-402-original.jpg), [403](../../artifacts/qa/stage-2e-smoke-070-403-original.jpg). These are the exact locally rendered JPEGs sent to Cloudinary, not model-approved pictures. All three uploaded originals were deleted and confirmed absent through the production asset verifier, with derivative invalidation requested; the one Files API page part was deleted successfully. Firestore writes used the strict isolated broker fixture, not live documents. No project was published, rules were deployed, production setting was changed or git push was performed.

## Historical paid smoke at the approved $0.60 total cap (incomplete)

The user replaced the earlier $0.20 cap with $0.60 and explicitly required the exact production output allowance and cache behaviour. The earlier proposal to reduce output or remove cache directives was rejected and **never implemented**. The fixture contained only page 1 of Cinema City Price List.pdf, asking for drawings 401, 402 and 403. The production requestFor, sdkModel, runTurn, AssistantCutStore and runPictureCheck paths are used by [the reusable runner](../../artifacts/qa/stage-2e-paid-smoke.mjs). Firestore runs against the isolated broker REST fixture; Files API upload, token counting and generation are real. The runner would use the real signed Cloudinary paths for cuts and derivatives, but this attempt stopped before any Cloudinary operation.

Command used for this single attempt:

`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./tests/loader/register.mjs artifacts/qa/stage-2e-paid-smoke.mjs --execute-approved-060`

The cutting request used all 14 production tools, adaptive thinking, medium effort, **16,000 max_tokens** and the existing **1-hour system/first-user/last-user cache directives**. Neither output nor caching was changed. The standalone check was prepared with review_picture_cuts only, low effort, a 1,024-token allowance for three cuts and no cache directives. The runner asserts that the paid request equals its counted production request. Its outer total-budget guard conservatively includes possible 1-hour cache writes and reserves $0.10 for the check. The real free preflight fitted: $0.458968 cutting upper bound + $0.100000 check headroom = $0.558968 below $0.60. The representative three-image check count reserved $0.063880; this is an estimate, not a verdict or a paid charge.

Full actual output, including the failed continuation guard:

```text
Approved total smoke cap $0.60; production settings unchanged. Page 1 alone; drawings 401, 402, 403.
Preflight: cutting upper bound including possible 1-hour writes $0.458968; representative three-picture check $0.063880; reserved check headroom $0.100000; combined upper bound $0.558968 <= $0.60.
One page staged through the real Files API (24-hour expiry).
cut count: input 15105; output allowance 16000; production reservation $0.389484; smoke upper bound $0.458968; actual so far $0.000000.
cut: sending unchanged production request (paid call 1).
cut usage: {"input_tokens":4,"cache_creation_input_tokens":11331,"cache_read_input_tokens":0,"cache_creation":{"ephemeral_5m_input_tokens":0,"ephemeral_1h_input_tokens":11331},"output_tokens":159,"service_tier":"standard","inference_geo":"global","output_tokens_details":{"thinking_tokens":131}}; actual cost $0.093844; stop tool_use.
Normal proposal-tool continuation requested; it will be freshly counted against the same total cap.
Smoke stopped: Smoke total cap refused before inference.; actual known total $0.093844; paid calls 1; no automatic retry.
Cleanup: 0/0 uploaded originals/derivatives deleted; source-file failures 0. No live Firestore writes, publication, deployment or push.
```

[Exact stdout](../../artifacts/qa/stage-2e-paid-smoke.txt) and [sanitized usage/result record](../../artifacts/qa/stage-2e-paid-smoke-result.json). No credentials, signed thinking blocks or private history are committed.

Actual billed-token arithmetic, using the existing usageMicroUsd rates:

| Usage | Tokens | Rate per million | Actual cost |
| --- | ---: | ---: | ---: |
| Fresh input | 4 | $4 | $0.000016 |
| 1-hour cache creation | 11,331 | $8 | $0.090648 |
| Cache read | 0 | $0.20 | $0.000000 |
| Output, including 131 thinking tokens | 159 | $20 | $0.003180 |
| **Total, one paid response** | | | **$0.093844** |

This total is derived from the actual response usage, not the $0.389484 production reservation or the $0.458968 smoke upper bound. The tool was get_draft and stop_reason was tool_use. **401, 402 and 403: no verdict (check not reached). Recuts: zero.** The model did not refuse the task or produce a bad cut; the harness stopped it before the next inference. No drawing numbers were confirmed. The one uploaded source file was deleted successfully; no Cloudinary asset or live Firestore document was created.

### Harness failure, correction and paid-retry review note

The cap refusal in the captured output was a **harness error**, not evidence that the production continuation exceeds $0.60. Production cachePrefixHash hashes raw conversation messages, before requestFor adds cache_control markers to its copy. The smoke incorrectly quoted from that SDK copy. Its continuation therefore lost the matching warm prefix and reserved cold input. The first paid response had reported 11,331 cached tokens; the harness should have used the same raw prefix as runTurn. The corrected [smokeQuote helper](../../artifacts/qa/smoke-budget.mjs) now receives raw turn messages and asserts that their production request exactly matches the counted/inference request. [A regression test](../../tests/assistant-smoke-budget.test.ts) proves that a modelled 18,000-token tool continuation retains the 11,331-token warm prefix, fits the shared cap with check headroom, and refuses a changed output allowance. This is a regression example, not a recovered real count or a second paid run. No production budget or model code changed.

The completed response/history existed only in the harness process, and cleanup deleted the source part after the guard stopped the attempt. The original paid checkpoint therefore cannot now be continued with its genuine signed thinking and original Files API id. Starting again would repeat the paid read. Part 1 of the brief says the check is the only deliberate exception to "never retry/resume a paid call automatically"; a fresh cutting run is outside that exception. The runner keeps its one-attempt flag and makes no second paid run. It does not fabricate a thinking signature, drop thinking from the inference history or change production allowances to make a retry fit.

At that stop, the approved $0.60 total had **$0.506156 remaining** after the actual $0.093844 charge. That was below a fresh cold cutting upper bound plus the reserved check headroom ($0.558968). Even the representative check reservation instead of that headroom would make a fresh attempt plus the already billed response $0.616692. A new attempt therefore needed explicit approval and a revised total cap; the proposed **$0.70 cumulative total, including the $0.093844 already spent**, would leave $0.606156. It had not been implemented or executed at the time of this note. The user subsequently approved one fresh attempt under that cumulative cap; its failed check and receipts are documented above. Production settings, the $0.50 picture-check cap, Firestore rules and per-drawing confirmation remained unchanged.

## Historical smoke preflight: refused by the $0.20 total cap

The user explicitly approved check 4 after commit 794aace. Its fixture is **page 1 of Cinema City Price List.pdf alone**, with drawings **401, 402 and 403**, followed by the standalone picture check. The free preflight uses the unchanged production requestFor and sdkModel.count; the file placeholder receives the existing 6,000-token allowance. It makes no Files API upload or inference request.

Command:

`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./tests/loader/register.mjs artifacts/qa/stage-2e-smoke-preflight.mjs`

Real output:

```text
Approved smoke fixture: Cinema City Price List.pdf, page 1 alone; requested drawings 401, 402, 403; no other page or history.
Real count_tokens accepted the unchanged production cutting request: 14 tools; adaptive thinking; medium effort; existing 1-hour cache directives.
Raw real input count: 9102; Files API allowance: 1 x 6000; reserved input tokens: 15102.
Initial cutting request: buffered fresh input reservation $0.069472; 16000 output tokens reserve $0.320000; maximum reservation $0.389472.
Total authorized cap: $0.20. Initial request alone EXCEEDS this cap, before the standalone picture check.
REFUSED before inference. The brief requires refusal when the estimate exceeds $0.20; no request shape or output limit was changed to make the smoke fit.
Paid inference calls: 0; actual inference spending: $0.000000; usage: none (no generation); verdicts: none, check not started; Files API uploads: 0; Cloudinary uploads: 0.
```

**Actual inference spending: $0.00. Usage: no generation response. Verdicts: none.** This is a preflight refusal, not a successful paid smoke or a model-quality result. The initial request already exceeds the whole authorized cap, so no second check was counted or started, no drawing was uploaded, and no live proposal, spending ledger, rules release or project was written. No automatic retry occurred.

### Historical cost-change review note (superseded by the user's $0.60 approval)

The authorization covers a $0.20 total run, not an uncapped first call followed by a capped check. The ordinary assistant cutting turn still reserves 16,000 output tokens. At the existing $20/M output rate, that output allowance alone is $0.32. The real input count is 9,102 tokens plus the conservative 6,000-token page allowance. The existing production reservation adds its 15% buffer and fresh input at $4/M, giving $0.069472 input and a $0.389472 maximum before the check. Possible 1-hour cache-write pricing can increase input spending further; it cannot make this refusal fit.

The previous $0.307420 Cinema City figure established that the new 35-image **check** fits its own $0.50 cap. It did not establish that a normal cutting turn plus a check fits the smoke's separate $0.20 total cap. I should have checked that distinction before asking for go. The brief expressly says to refuse an over-cap estimate, and to write a half-page note and stop for review before a deviation that changes cost.

A proposed way to retain the $0.20 total cap was a smoke-only request wrapper: keep the normal cutting system, tools and page, limit the initial turn to 2,048 output tokens and remove cache-write directives. The standalone check would keep its existing 1,024-token allowance for three cuts. Count both stages and enforce a shared remaining budget before either paid call. Production settings, Firestore rules and number confirmation would stay unchanged. The user rejected this proposal and instead approved $0.60 with the exact production request shape. The wrapper was **never implemented or run**. The partial paid result under that later approval is documented above.

Commit locally; do not push. Rules publishing and production deployment remain separate later actions.
