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

Local gates passed: `npm run build`, `npm run lint`, `npm test` (exit 0).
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

Code deployment and production checks are next. Add the commit/deployment
and real read-only results here once completed. `qa-assistant-close-live.mjs`
uses GETs only, including the expected Georgian 401 assistant refusal.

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
