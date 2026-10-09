# Assistant closing work, 2026-10-09

Read `AGENTS.md`, `codex-finish-assistant.md`, and the complete
`claude-session-2026-10-08.md` first. The latest user authorizes finishing and
deployment, but **no paid model call or live data write without an explicit
yes**. Reply only in Georgian, briefly, one action at a time.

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

## Remaining steps with the user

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
