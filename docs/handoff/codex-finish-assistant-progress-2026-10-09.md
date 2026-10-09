# Assistant closing work, 2026-10-09

Read `AGENTS.md`, `codex-finish-assistant.md`, and the complete
`claude-session-2026-10-08.md` first. The latest user authorizes finishing and
deployment, but **no paid model call or live data write without an explicit
yes**. Reply only in Georgian, one user action at a time. The user explicitly
asked for a thorough explanation of progress, purpose and their next action;
the brief's earlier instruction to keep every answer short no longer applies.

## Parts 1 and 2: implementation and free verification

- The preview has a fixed-height column, its own scrolling content, and a
  nonshrinking sticky confirmation footer. The footer states that the site
  changes only after confirmation. Long blocker text cannot push the button
  offscreen.
- Successful confirmation appends the Georgian outcome and project link to
  the ordinary text transcript. It survives reload and uses the existing
  office mirror, without a new stored field or rule. The phone preview closes
  to reveal the outcome. A delayed refresh is reported honestly. Public
  projects link to `/ka/projects/[slug]`; VIP links stay in the authenticated
  project editor because VIP has no ordinary public route.
- The assistant header opens the Georgian "How it works" guide. It covers
  all items requested by the brief, fits one laptop screen, and scrolls inside
  the phone dialog. Reading it starts no model call or write.
- The refresh path is unchanged: both new publication and confirmed edit
  await the existing authenticated `/api/revalidate` call. Project and board
  reads share `site-projects`; the endpoint expires it with `{ expire: 0 }`,
  so the next request blocks for fresh data. This was audited against the
  installed Next 16.3.8 documentation. Actual post-write production refresh
  still needs the approved Downtown run below.

Local gates passed: `npm run build`, `npm run lint`, `npm test` (494 tests,
99 suites, all passed, exit 0).
The first sandboxed build could not fetch existing Google fonts; the network-
enabled rerun passed. No font or palette change. Static scan: 127 assets,
no repository project names/slugs in client output.

`scripts/qa-assistant-final.mjs` now supports `ASSISTANT_QA_BASE` and
`ASSISTANT_QA_OUTPUT`. The actual compiled screen passed confirmation geometry
checks before and after preview scrolling at 1440x768, 1280x720, 1024x768 and
390x844; screenshots also cover 1440x900. New/edit confirmations each request
one refresh, show the correct project link, and preserve the success through
reload without repeating publication. Help opens without a call/write. The
rest of the existing free assistant checks passed too. Model, identity,
staging, uploads and writers are strict fixtures; only public Drive listing
and the price-list download are real. This does **not** establish real model
reading quality or real publication.

Evidence: `artifacts/qa/assistant-close-{build,lint,test,browser}.txt`,
`artifacts/qa/assistant-close-local/` (screenshots and browser result).
The initial browser run hit its 10-second navigation timeout after the login
screen had rendered. Navigation now allows 60 seconds; the rerun passed.

Read-only rules verification passed: deployed source equals `firestore.rules`
byte-for-byte, SHA-256
`26f9b7f08d42992a02217cea748fddbcf534fed0522919b49a9dafdb9e578c22`.
Rules, indexes, assistant prompt and tool schemas are unchanged. No rules
deployment, SDK upload or model call was needed. The pre-existing modified
`stage-2e-standalone-{check.txt,count.json}` files were left untouched.

## Deployment

Implementation commit `fce3ce6` was pushed to `origin/main`, including the two
previous unpushed handoff commits. Production deployment
`dpl_9Gk39pXMtdxaVznzkxt8EM8SkLrH` reached Ready and owns the live domain:
`https://adressrealty-l9evtjl0v-erekle-bazanovis-projects.vercel.app`.

Real GET smoke passed on `https://adressrealty.com`: `/admin/assistant`,
`/admin/login`, and `/ka/projects/cinema-city` returned 200;
`/api/admin/assistant` returned 401 with `ოფისის ანგარიშით შედით.`
Evidence: `artifacts/qa/assistant-close-live/smoke.json`.

The same isolated browser QA passed against the **actual production bundle**,
including the sticky footer and guide, new/edit success links, reload, free
answers and the other existing checks. Thirty screenshots at 390/1440 and
the result are in `artifacts/qa/assistant-close-production/`; core screens
were visually inspected. Production identity/model/uploads/writers were
intercepted, not exercised live. The first production QA attempt stopped
because Playwright refuses to continue HTTPS as HTTP; the test now fulfils
link requests from its isolated local relay. The rerun passed. This changes
the test harness only, not application networking.

Production logs for the preceding 30 minutes: 23 entries, no error/fatal
entry; the one assistant entry was the expected unauthenticated request.
Saved in `artifacts/qa/assistant-close-production-logs.jsonl`. No real paid
turn or real confirmed edit happened during these checks.

The final handoff and relay fix are a follow-up commit; application code is
unchanged from the tested implementation. Parts 1 and 2 are deployed and
verified. The next user action is to open the existing Downtown conversation
and send a screenshot, **without sending a paid message yet**.

## Remaining steps with the user (superseded by the budget audit below)

1. Ask Erekle to open the existing Downtown conversation in `/admin/assistant`
   and send a screenshot. Do not send any message or publish on their behalf.
2. Before the next paid turn, state the expected $1-2 cost and that the brief
   recorded about $3 balance (not a freshly verified balance). Obtain their
   explicit yes, then give the ready eight-point answer from the brief.
3. Use free preview answers where possible. Wait for the user's screenshots.
   Confirm 85 apartments and no blockers before their separately approved
   publication. Drawing-number confirmation remains their action; publication
   without drawings is acceptable if funds run out.
4. Read production assistant logs, including failures inside HTTP 200 streams.
   After publication, verify through the read-only owner helper: 85 units;
   A/B/C/E; C403 85.4 m²; E2xx floor 2, E3xx floor 3; available statuses;
   prices equal the PDF. Report mismatches, never silently correct live data.
5. Give the brief's billing handover message (founders' card, Anthropic
   Settings > Billing, $30-50 monthly limit). Update this note with results.

The whole brief is **not complete** until the real run and live verification
finish. No paid call or live project/board/draft write has been performed in
this session.

## Latest user steering: only $2 API credit remains

The user supplied the Downtown screen and reported **$2 remaining on the
Anthropic account**. This is their reported balance, not a balance queried
from billing. It is different from the conversation's historical spending
and its internal ceiling. They asked whether the result is good and how to
continue. They have not approved any paid inference or live write.

Owner-authenticated read-only audit on 2026-10-09 found:
- draft `57380a6c-0e88-4ad7-8268-4e74898908ed`, new `tbilisi-downtown`;
- 64 apartments, eight unanswered office questions, 15 publication blockers;
- missing C403 and E201-E210/E301-E310 (21 apartments);
- spent $2.873221, reserved $0, ceiling **$6**, nine calls, no pending call;
- last cache record 2026-10-08T15:07:51.975Z, therefore cold;
- **no remaining staged sources**, after fully paginating the owner's source
  collection. The stored draft remains; original files/history are browser
  IndexedDB data, not verified by this server audit.

Do not tell the user to blindly send the ready answer into the old chat:
`runTurn` rejects absent/expired history file references before inference.
The 24-hour prepared-file policy is an existing decision; do not bypass it
or rewrite signed history. A fresh text/table-based run needs preparation
and a separate paid approval, or the founders can fund the intended full
PDF/picture workflow. An offline table preparation alone does not establish
that founders can complete the assistant independently.

Free local audit parsed every table row from the already extracted 86-page
price PDF: **85 unique apartments**, A 17 / B 22 / C 16 / E 30, accepted by
the ordinary proposed-board validator. Existing 64 rows match the source
for price, area, floor and status. No claims were made about their plan names
or drawings. Proposed E floors and the four contradictory plan types are
kept separately from printed values. **C403 needs an office decision:** the
handoff proposes 85.4, while printed total 66.9 also equals printed suite
55.2 + balcony 11.7. Do not present 85.4 as an arithmetic fact proved by that
row or silently write it.

Local evidence: `artifacts/qa/downtown-current/{summary.json,draft-read.json,
expected-85.json,local-price-audit.json}` and the two local audit scripts.
All audit calls were GETs. No upload, inference or live data write occurred.

Prepared `artifacts/qa/downtown-text-count.mjs` for a **free count only** of
a proposed fresh first request containing the full extracted price text and
eight handoff answers, unchanged production prompt/tools, 16,000 output
tokens, no image cuts. This is not the old conversation's next request and
not a whole-turn price: tool continuations would cost extra. Conservative
fresh-input pricing includes 1-hour cache writes at $8/M with the 15% buffer.
Before panel use, a browser-supported spreadsheet must be prepared; the
panel does not accept arbitrary `.txt` attachments.

The sandboxed count could not connect. The network-enabled attempt was
**rejected by automatic approval review** because it would send the full
developer price text and prepared answers to Anthropic without separately
approved content transfer. No count request reached the service, and no
price is available. Do not work around the rejection. Asked the user through
an asynchronous question for **only this free counting/content-transfer
approval**, distinct from paid inference and live-write permission. The user
subsequently answered **yes, only free counting**; see the result below.
Count_tokens is free according to Anthropic's official docs:
https://platform.claude.com/docs/en/build-with-claude/token-counting

Application code and production deployment are unchanged by this audit.
Next: prepare the data for review without writes, then ask for explicit paid
approval only for a concrete bounded test. Do not promise the remaining $2
covers full Downtown reconstruction plus drawing extraction.

### Approved free counting result

On 2026-10-09T19:26:36.174Z, reran the exact prepared script after the user's
explicit content-transfer/free-count approval. The real count_tokens call
succeeded with the full 86-page extracted text, 85 apartments, eight ready
answers, unchanged production prompt and all 14 tools:
- input: **27,475 tokens**, fresh (no assumed cache);
- output allowance: unchanged **16,000 tokens**;
- conservative input allowance at $8/M for 1-hour cache writes, including
  the 15% count buffer: **$0.252776**;
- full output allowance at $20/M: **$0.32**;
- **first inference allowance: $0.572776**, round up to **$0.58** for the
  user. This is not actual spending or a whole-turn/project quote;
- paid inference calls **0**, count charge **$0**, uploads **0**, live
  writes **0**. No subsequent model continuation was started.

Receipt: `artifacts/qa/downtown-current/text-count.json`. Authorization is
still only for free counting, not paid inference, uploads, staging, proposal
changes or publication. This input scenario remains a fresh text-only plan;
the real original-PDF/picture workflow and old chat continuation have not
been priced or tested by this count.

## Closing fix discovered through the Downtown audit: file expiry upfront

The user asked whether Downtown work is how we discover missing assistant
behavior. Clarified that it is a representative real add-project workflow,
not a requirement to polish that particular public project or proof of every
input type. Manual preparation of a table is not proof of real PDF reading.

Free code audit found the server already refuses missing/24-hour-old
file-backed history before token counting or claiming spending, but the
client invited another send/new attachments and its retention line omitted
the 24-hour limit. Fixed that office friction, without changing retention,
signed history, stored data, the prompt/tools or model:
- `readingFilesExpired` checks only the PDF/photo file ids actually embedded
  in history; inline text and unrelated old sources remain usable;
- a visible Georgian composer notice explains the expiry, preserved proposal
  and next step; new sends/attachments are disabled;
- send/attachment handlers recheck at the action boundary, including when
  an idle tab crosses the deadline, before sharing/staging/uploads;
- existing proposal review, free answers and confirm remain independent;
- the first reading's retention message states the maximum 24 hours.

Build, lint and tests passed: **497 tests, 99 suites, zero failures/skips**.
New tests verify missing/expired PDF/photo references and the exact deadline
stop before counting/claiming/inference, preserve draft/spending, and do not
block inline evidence. Actual local compiled browser QA passed with strict
identity/model/upload/writer fixtures, including expired-history warning,
disabled composer/attachments and successful confirmation of that stored
edit. Only the existing public Drive adapter reads real files.

Evidence: `artifacts/qa/assistant-expiry-{build,lint,test,browser}.txt`,
`artifacts/qa/assistant-expiry-local/`. Inspected the 1440 warning/confirm
screen and 390 review. Added a separate 390 chat screenshot/assertion for
the production QA below so expiry is also visible outside the phone preview.
Implementation commit `010c403` is pushed. Production deployment
`dpl_Hwjm779tPmcwQq2YAtCktmJwNTCZ` reached **Ready**, with the live aliases:
https://adressrealty-gus1k6bqj-erekle-bazanovis-projects.vercel.app

Actual production compiled browser QA passed with **34 screenshots**,
including the separate visible 390/1440 expiry notice, disabled sends/new
attachments, and successful confirmation of the preserved proposal. Inspected
both chat screenshots. Identity/model/uploads/writers remained strict fixtures;
paid calls and live writes are zero. GET smoke passed: assistant/login/Cinema
City pages 200, unauthenticated assistant API 401 with Georgian sign-in copy.
Production logs for the preceding 30 minutes: **39 entries, zero error/fatal**.

Evidence: `artifacts/qa/assistant-expiry-production/`,
`assistant-expiry-production-browser.txt`, `assistant-expiry-live.txt`,
`assistant-expiry-deploy-ready.txt`, `assistant-expiry-production-logs.jsonl`.
The local QA server was stopped. Rules/indexes/prompt/tool schemas are unchanged.

No paid inference, file upload or live project/draft/board write occurred.
The next real quality test still requires original evidence, explicit paid
approval, and separately approved publication. Existing Emin/Cinema City
edit is evidence for the edit path; a founder's completed add-project path
and post-write live refresh are still outstanding.

Latest direction: keep Downtown as the acceptance example for adding a new
project. The prepared 85-row local comparison is an oracle, not replacement
evidence proving the model can read original PDFs. The next paid plan must say
which original evidence/path is exercised, what is excluded, how spending is
bounded across continuations, and whether live proposal writes are authorized.
The user has so far authorized only the free text count. Do not infer paid or
write permission from their question about the development direction.
