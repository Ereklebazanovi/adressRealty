# Assistant closing work, 2026-10-10

Continue after `codex-finish-assistant-progress-2026-10-09.md`. Read the full
`AGENTS.md`, original finish brief and Claude session before editing. Replies
remain Georgian. The user's latest instruction is to continue where we stopped.
They authorize deployment, but still require a separate explicit yes for any
paid model inference or live data write. Their reported API balance is $2;
it has not been queried from billing. Free-count permission is not paid consent.

## Approved original-PDF metadata counting

The exact browser PDF adapter prepared the local, original 20,262,516-byte
86-page commercial proposal. All 86 pages require visual PDF evidence; none
became text-only. The adapter's output-allowance row hint totals 4,050. This is
a heuristic, not the apartment count: the independent source audit still has
85 apartments.

Automatic review initially refused sending the additional 86 page labels/types
under the earlier text-only permission. No request ran. The user then explicitly
approved **only free counting of those metadata and the same eight answers**.
The approved count succeeded at 2026-10-10T10:07:00.070Z:

- metadata/system/tools: 19,756 tokens;
- production file estimate: 86 x 6,000, totaling 535,756 input tokens;
- conservative fresh input at $8/M with 15% buffer: $4.928960;
- full 32,768 output allowance: $0.655360;
- **first-inference allowance $5.584320**, not an actual bill or whole-turn quote.

The endpoint cannot count Files API sources. The script sends placeholders
and metadata, then adds the existing conservative 6,000-token estimate per
visual page locally. **No PDF bytes were sent or staged.** The PDF token count
is not exact. At this metadata-only stage, no inference, pictures or
continuations had run. The later approved paid sample is recorded below.

The approved eight-page subset of the same metadata was counted at
2026-10-10T10:11:35.749Z: 10,836 endpoint tokens plus 48,000 estimated PDF tokens;
300 heuristic rows; 32,768 output tokens; first-inference allowance
**$1.196656**, rounded up to $1.20. No whole-turn price is inferred from it.
Counting charges, paid calls, uploads and live writes are all zero.

Receipts: `artifacts/qa/downtown-current/{original,sample}-preflight.json`.
Script: `artifacts/qa/downtown-original-preflight.mjs` (default local-only;
`--count` free metadata count; `--sample` selects the eight original pages).

## Reviewable small test and spending guard

`output/pdf/downtown-assistant-test.pdf` copies original pages
2, 31, 33, 44, 51, 52, 67, 77: A101, C403, C405, B502, C501, C502, E201, E301.
The original contradictions remain intact. Reopened all eight pages, compared
their full extracted text and SHA-256 hashes of rendered PNGs against the
original, then visually inspected every page through the contact sheet and
the important full-size pages. All texts and rendered pixels are unchanged.
The sample is 4,231,281 bytes. No model was involved in preparing it.

The local `artifacts/qa/downtown-bounded-read.mjs` uses the production prompt,
all 14 tools, `runTurn`, and strict draft dispatcher with an in-memory/local
store. Default mode forbids network and uses mock model responses. The real
test required an explicit user yes and `--paid-approved`:

- only these eight original PDF pages and the prepared office answers;
- sends those pages inline, allowing free counting of the actual PDF bytes
  immediately before every inference; this transport differs from deployed
  Files API staging and must be reported;
- **$1.50 total experiment allowance**, at most three calls including tool
  continuations, full fresh-input 1-hour-write rate plus 15% buffer and the
  complete output allowance checked before each inference;
- persists a possible charge before a call and its usage before continuation;
- unknown usage keeps the full allowance reserved and stops; no error retry;
- refuses to overwrite/rerun an existing paid checkpoint;
- no Firebase/Cloudinary/Files API writers, publication or photo cutting.

Dry, cap-refusal and unknown-usage simulations passed without network or
charge. The normal mock created eight validated local rows and retained the
C403 question. A simulation exhausted headroom after one call and refused the
next before inference. An interrupted simulation kept its allowance and made
no second attempt. These prove the guard, **not real reading quality**.
Evidence: `artifacts/qa/downtown-current/bounded-{dry,cap,unknown}/`.

C403's 85.4 remains an unconfirmed handoff proposal; printed 66.9 equals
55.2 + 11.7. Do not silently treat the handoff correction as established truth.
The comparison records printed values, model proposals and the earlier
proposed corrections separately. Before the paid approval, no model had read
this sample. Full 85-unit reconstruction, picture cutting, founder publication
and real post-write refresh remain outstanding.

## Closing correction: reserve the 1-hour cache-write price

The audit found `reservation` priced fresh/extended chat input at $4/M although
`requestFor` requests 1-hour cache writes and final usage charges them at $8/M.
This could admit a call that did not fit the conversation's actual headroom,
and understate unknown spending after interruption. It now reserves $8/M for
the fresh portion, with the existing 15% buffer. A reported matching prefix
younger than 55 minutes still reserves the existing $0.20/M read price. Actual
charges continue to come exclusively from returned usage. No historical
ledger was changed. Standalone picture checks have no cache-write directive
and keep their existing $4/M reservation.

Updated the smoke helper to remove its old separate $4/M surcharge because
production now includes that premium itself. Updated the corresponding
existing numeric expectations and added two regression tests: complete 1-hour
write/max-output and unknown-usage coverage, and an unaffordable cold write
refused before claiming or inference. Updated `AGENTS.md` to describe the
current reservation. Local generated PDFs/renders are ignored by Git.

Build, lint and the full suite passed: **499 tests, 99 suites, zero failures or
skips**. Static scan checked 127 assets with no repository project names/slugs
in client output. The first build/test attempt exposed a nullable-usage type
in the new test and the smoke helper's duplicate surcharge; both were fixed
and the complete gates rerun successfully.

Evidence: `artifacts/qa/assistant-budget-{build,lint,test}.txt`.
System prompt string, model, schemas, rules, indexes and retention policy are
unchanged. Deployment verification and the subsequently approved local paid
experiment are recorded below. No live publication happened.

## Approval gate before the paid test

The explicit question required permission to send **only these eight PDF pages**
for the exact free count and then a bounded paid local reading experiment,
total allowance $1.50, no live proposal/project/board writes. Prior approvals
do not cover PDF content transfer, paid inference or publication. Do not run
the paid mode until a new explicit yes arrives. This is a reading-quality
experiment, not a substitute for a founder completing the real add workflow.

The billing handover remains instructions only: the founders can use their
card on the existing Anthropic account or use their own API account and keep
a monthly limit. Do not change billing or send them a message on the user's
behalf. After a real founder run, verify the published result and refresh with
read-only owner access; live corrections need a separate explicit yes.

## Budget correction deployed and verified

Commit `f9a2bce` is pushed. Production deployment
`dpl_G1NwEKSB3hFTyHf1FmTBUttjguDj` reached Ready and owns the live aliases:
https://adressrealty-pkvg8ofv0-erekle-bazanovis-projects.vercel.app

The actual production bundle passed the strict isolated browser QA with 34
screenshots, no UI errors or phone overflow. Model/identity/staging/writers
were mocked, public Drive listing/downloads real. Inspected the 390 ceiling
screen and 1440 new-project preview. GET smoke: assistant/login/Cinema City
200; unauthenticated assistant API 401 with Georgian sign-in refusal. The
most recent 100 production log entries had zero error/fatal or HTTP 5xx.
That is the returned log window, not a claim about all historical logs.
Evidence: `artifacts/qa/assistant-budget-production/`,
`assistant-budget-deploy-ready.txt`, `assistant-budget-production-logs.jsonl`.

## Explicitly approved local paid reading: completed within the cap

The user answered **yes, only this test, up to $1.50 total** to the question
covering transfer of the eight original PDF pages/eight prepared answers,
exact free counts before inference, at most three paid calls, local results
only, no live data writes. Ran `--paid-approved` once; it cannot be rerun
over its existing checkpoint.

Three exact free counts and **three paid calls** completed. First actual PDF
input count was 25,248 tokens, with a full first-call allowance $0.887648.
Returned usage across all calls billed **$0.405618**, with **$0 unknown or
reserved**, below $1.50. Receipts equal the local ledger. No call exceeded
its preflight allowance. No fourth call or automatic retry was made. No
Firebase/Cloudinary/Files API upload/write or public refresh was attempted.
The transport was inline PDF evidence, not deployed Files API staging.

The local proposal contains only A101, with source-matching price, area and
floor. **Do not call this eight completed apartments.** All seven remaining
apartments are explicitly named in unanswered questions: C403 area,
C405/C501/C502/B502 type, and E201/E301 floor. The model detected all three
targeted contradiction groups, including C403's conflicting drawing/table
figures; it did not accept 85.4 as established truth. Additional questions
cover floor-count meaning, developer name and missing translations. The
input deliberately marked the eight handoff answers as prepared for office
review rather than confirmed, so questioning those facts is not a refusal
to honor an actual confirmed office answer.

The run stopped at its three-call limit with a partial proposal; all results
were retained. It did not establish full 85-unit reconstruction, picture
quality, production staging/counters, independent founder use, publication,
or post-write refresh. Original live Downtown proposal was not modified.

Evidence: `artifacts/qa/downtown-current/bounded-paid/{checkpoint,events,
comparison,audit}.json`; the audit asserts cap, usage, source matches and
explicit question coverage for every missing sample apartment.

## Real failure found: valid office question rejected as formatting

One C403 `ask_office` was refused despite being plain Georgian with no
technical words. Its question ended with a question mark followed by
"Please name the developer source." `uniqueOfficeReply` inserts a newline
there. `runTurn` compared that formatted text to the original string and
mistook the harmless change for invalid office copy. The third already
approved call rephrased the question. No extra call beyond the approved
three was used to repair it.

Separated validation from formatting through `officeQuestion`: non-Georgian
or forbidden technical/publication wording remains refused; valid questions
are normalized and sent to the same strict dispatcher. Em dashes are mended
to a plain hyphen for visible copy. Unknown keys and all tool schemas retain
their existing validation. The `ASSISTANT_SYSTEM` string is unchanged; only
the local reply/question helper in its module changed.

Regression test covers a question with a follow-up sentence and an em dash,
recorded in one call without a paid repair. Existing bad-copy/inferred-answer
refusal tests remain. Full gates passed: build, lint, **500 tests in 99 suites,
zero failures/skips**, static scan 127 assets. The saved billed responses are
also replayed offline through the corrected runner, with network forbidden;
this does not spend again. Evidence: `assistant-question-{build,lint,test}.txt`
and `artifacts/qa/downtown-current/bounded-replay/`.

The question correction's production deployment and checks are recorded below.
No further paid inference is authorized: this specific three-call experiment
is complete.
The next user action is an office/developer confirmation of C403's correct
total area. The full founder add workflow remains outstanding.

## Question correction deployed and final read-only state

Commit `556ae17` is pushed. Deployment `dpl_29uiNTCQwMxNqgnfR4zctkkKnhuf`
reached Ready and owns adressrealty.com and the other production aliases:
https://adressrealty-910rvtydg-erekle-bazanovis-projects.vercel.app

The actual production bundle again passed strict isolated browser QA: 34
screenshots, no UI errors or phone overflow, zero paid calls and live writes.
Identity, model, staging and writers were fixtures; public Drive reads were
real. Visually inspected the laptop new-project preview and phone preview
with expired evidence, both keeping the confirmation footer visible.
Public GETs: assistant/login/Cinema City 200; assistant API 401 with the
Georgian sign-in line. The returned 100 recent production log entries had
zero error/fatal or HTTP 5xx. Evidence:
`artifacts/qa/assistant-question-production/`,
`assistant-question-deploy-ready.txt`, `assistant-question-production-logs.jsonl`.

Owner-authenticated GET audit at 2026-10-10T10:52:36.048Z found the original
Downtown proposal still at 64 apartments, 21 missing, eight questions and 15
publication blockers. Its original ledger remains $2.873221, ceiling $6,
nine calls, no pending/reserved spending. No prepared reading-service source
remains. The local sample's $0.405618 is separate from that office ledger.
No live proposal, project, board or ledger was written. Read evidence:
`artifacts/qa/downtown-current/final-owner-read/`.

An asynchronous user question asks whether the developer has confirmed
C403's total area or whether it is still unknown. It is a data clarification,
not permission to publish or make another paid call. The original finish
brief's target of 85.4 must remain unconfirmed until the office supplies a
reliable correction; the visible price calculation alone does not prove it.

## Billing handover instructions prepared, no account changes

Official billing instructions checked on 2026-10-10:
https://support.claude.com/en/articles/8977456-how-do-i-pay-for-my-claude-api-usage
https://platform.claude.com/docs/en/api/rate-limits#setting-your-own-spend-limit

The founders can sign in to the existing API Console organization using an
Admin/Billing role, open Settings > Billing, replace the payment method with
their card, buy prepaid credits and set a monthly spend limit there (for
example $30-50, their choice). A monthly limit is not a recurring subscription.
Using a new organization instead requires a separately authorized API-key
configuration change before this site's traffic uses it. No billing change,
credit purchase, API-key change or external message was made. Send-ready
Georgian wording for Erekle to use:

> ასისტენტის გამოყენების ხარჯი თქვენს ანგარიშზე გადავიტანოთ. არსებული
> adressrealty@gmail.com-ის ანგარიშში გახსენით Claude Console, შემდეგ
> Settings > Billing. დაამატეთ თქვენი ბარათი, შეავსეთ API-ის ბალანსი და
> დააყენეთ თვიური ხარჯის ზღვარი, მაგალითად $30 ან $50. იხდით გამოყენების
> მიხედვით; ეს თანხა ფიქსირებული ყოველთვიური გადასახადი არ არის.

Complete: confirm visibility/success link, in-panel founder help, expired-file
notice, conservative chat reservations, valid-question formatting, bounded
reading-quality test, deployment checks and handoff notes. Remaining: all 85
Downtown apartments with confirmed contradictions and required project facts,
independent founder add acceptance, authorized publication, read-only live
verification and actual post-write refresh. Existing Cinema City founder edit
success remains evidence for editing, not proof of this new-project workflow.

## User-requested pause and exact resume checkpoint

The user answered the C403 clarification: **they do not know its correct
area**. They are shutting down the laptop and explicitly ask to pause, save
the exact stopping point, and resume when they write "continue" in Georgian.
Do not keep working in the background. C403 remains unresolved; neither 66.9
nor 85.4 is an office-confirmed correction. Do not ask the same question again
as though the user had never answered.

Latest pushed checkpoint before the pause: `884066e`, notes only; application
code is `556ae17` plus budget correction `f9a2bce`. Final production deployment
`dpl_9G5gtPZuLHNg4WAtXZJr4B78pRdm` reached Ready and owns adressrealty.com:
https://adressrealty-pxsr1cov2-erekle-bazanovis-projects.vercel.app
Final GET smoke passed (three pages 200, assistant API 401); the returned
100 recent log entries had zero error/fatal/5xx. Receipts:
`artifacts/qa/assistant-final-notes-deploy-ready.txt`,
`artifacts/qa/assistant-final-notes-production/`,
`artifacts/qa/assistant-final-notes-production-logs.jsonl`.

Resume from here, not from a new investigation:

1. Read this checkpoint, the original brief and Oct 9 progress notes. Preserve
   all deployed fixes and already completed 500-test/production verification.
2. The approved eight-page experiment is finished: three calls, $0.405618,
   no unknown/reserved charge, no live writes. Do not rerun `--paid-approved`
   or spend the unused portion of $1.50. Its three-call authorization is used.
   Paid receipts and offline replay are already saved under
   `artifacts/qa/downtown-current/bounded-{paid,replay}/`.
3. Original Downtown remains a new-project proposal with 64/85 apartments,
   missing C403 and E201-E210/E301-E310; eight questions and 15 blockers.
   Prepared evidence has expired; local original PDF and test PDF survive
   on disk. Restaging/uploading is not authorized by this pause/resume message.
4. Continue independent **free local preparation** for the missing apartments
   and required publication facts using the existing 85-row source audit.
   Keep C403 explicitly unresolved pending developer evidence; do not turn
   the handoff's area hypothesis into a fact. Guide the user one step at a
   time in Georgian. Ask for a new specific approval only when a concrete
   next paid request or live write is ready for review.
5. Still outstanding: founder completes the real new-project add, correct
   85-row result, authorized publication and verified immediate public refresh.
   Billing handover text is prepared above; no billing change or message sent.

"Continue" resumes development, not permission for a paid model call, a live
data write, publication, billing change or automatic retry. This pause note
is saved locally; no additional production deployment is needed to pause.

## Resumed: assistant reliability is the user's priority

The user resumed, then explicitly clarified that adding Downtown is not the
priority. They do not know whether its PDF is current or what C403's correct
area is. Use Downtown as a test fixture, and test/fix the assistant so Emin
and Gubi can add and edit projects independently. Do not keep asking Erekle
to supply publication facts. This supersedes the original brief's requirement
to finish/publish Downtown as the immediate next task; it does not authorize
paid calls, live data writes, uploads or publication.

Read-only owner audit at 2026-10-10T12:20:50.035Z reconfirmed 64/85 apartments,
21 missing, eight unanswered questions, 15 blockers and the unchanged ledger
($2.873221 spent, $6 ceiling, nine calls, no pending/reserved cost). There are
40 proposed drawings and 40 unconfirmed labels; no numbered drawing is
office-confirmed. Evidence: `artifacts/qa/downtown-current/resume-owner-read/`.
The earlier eight-page experiment remains completed: three paid calls,
$0.405618 total. Its unused allowance must not be spent or rerun.

Public NEXT pages were read as evidence, never imported. The official FAQ
distinguishes September 2027 white-frame handover from March 2028 turnkey
handover. The public catalogue also differs from the saved PDF. These are
useful contradictory-source test cases, not authority to replace office data.
Neither C403 area nor PDF freshness was resolved. Local preparation and
public GET evidence are under `artifacts/qa/downtown-current/public-check/`.

### A reproduced confirmation failure, fixed without model/rules changes

Found a real client failure: after publishProject successfully committed,
an error saving/sharing local history or completing the conversation skipped
refreshSite and surfaced a generic confirmation failure. This could invite
another publication attempt. A later GET with the still-open server ledger
also overwrote the browser's already-acknowledged publication marker.

The screen now immediately locks an acknowledged write, records a success
message/link before follow-up work, handles local/share/completion failures
separately, and still requests the site refresh. The final refresh result
replaces the provisional message instead of duplicating it. Reopening keeps
an owner-local acknowledged publication closed even if the completion ledger
is stale. No success is claimed before the publication transaction or edit
confirmation actually returns successfully. Unknown commit responses and
persistent loss of every local copy are not newly proven by this change.

Added strict browser fault modes to `scripts/qa-assistant-final.mjs`:
`ASSISTANT_QA_CONFIRM_FAULT=complete|share|local`. Each injects one failure
after the mocked writer commits, and verifies success/link, one refresh,
closed state after reload and no repeat transaction. Use
`ASSISTANT_QA_LOCAL_INPUT=1` for an entirely local CSV fixture; the default
still performs the original real public Drive read. All identity, model,
staging and writer routes remain intercepted, including on a production
bundle. These modes never make a paid call or live data write.

Before the fix, the completion-failure case failed waiting for the success
message. After the fix, complete/share/local cases all passed at 390 and 1440,
with no UI errors or phone overflow. Each exercised the existing new/edit,
free answers, expired evidence, open picture question, deletion, ceiling and
VIP checks as well. Receipts: `artifacts/qa/assistant-confirm-before-local/`
and `assistant-confirm-{complete,share,local}/`. Visually inspected the
laptop acknowledgement and its visible project links.

Gates: build, lint, all 500 tests in 99 suites passed, zero failed/skipped;
static scan checked 127 assets. Evidence:
`artifacts/qa/assistant-confirm-{build,lint,tests}.txt`.
Prompt, tool schemas, rules, indexes and paid budgets are unchanged.

The first browser run's public Drive read failed because this workspace's
network sandbox returned EACCES for www.googleapis.com. It was not an app/API
failure. A separate authorized read outside that restriction, using the exact
Google adapter, returned 98 files and 14 successful GETs. No key was printed.
Evidence: `artifacts/qa/assistant-drive-probe.json`. The screen's refused read
also showed a plain Georgian failure and offered direct file attachment.

### Production verification completed

Application commit `73aa530` is on origin/main. Production deployment
`dpl_7xQ3bAF27pJJ2qMQtxEQhwPDCTD6` reached Ready and owns adressrealty.com:
https://adressrealty-c1u8o945o-erekle-bazanovis-projects.vercel.app

The actual production bundle passed the complete browser QA with the real
Drive listing/download (16 real GETs; 98 listed files; oversized brochure
excluded) and the injected completion failure. Added
`ASSISTANT_QA_CONFIRM_PHONE=1` to perform the final confirmation itself from
the 390-pixel phone preview, rather than only resizing screenshots. Its
success link was visibly above the composer, with the follow-up failure
stated separately. Visually inspected that phone result. Reload kept the
acknowledged project closed with no repeat transaction/reading/refresh.
Identity, model, staging and writers remain strict fixtures: zero paid calls
and zero live writes. This proves the production screen and real public Drive
transport, not a new real publication or paid Files API turn.

GET smoke: assistant/login/Cinema City 200; unauthenticated assistant API
401 with the Georgian sign-in line. The returned 100 recent production log
entries had zero error/fatal or HTTP 5xx. Targeted lint on the final QA script
also passed. Evidence: `artifacts/qa/assistant-confirm-production/`,
`assistant-confirm-deploy-ready.txt`,
`assistant-confirm-production-logs.jsonl`,
`assistant-confirm-production-log-summary.json` and `assistant-confirm-qa-lint.txt`.

The final pushed notes/QA-only revision triggers another ordinary deployment;
its Ready/smoke receipts go under `assistant-confirm-final-*`. Application code
is unchanged after the production verification above. Do not rerun paid tests
or write office data merely because the user says "continue".

Next work is acceptance of the assistant's real service paths with the office,
not completion/publication of Downtown. Any new paid reading, private-draft or
spending-ledger write, original-file staging/upload, or live confirmation
requires a specific fresh yes under the user's existing condition. Existing
Cinema City solo edit success and the eight-page local reading experiment are
separate evidence, not proof that every new project will work perfectly.
