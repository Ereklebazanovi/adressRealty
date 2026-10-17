# Assistant overhaul: implementation and verification (2026-10-17)

## Status

Implementation and free verification are complete. **The brief's paid founder
tests and live VIP publication/deletion are not yet performed.** Erekle has
authorized continuing the implementation, but retains explicit approval for
every paid model call and live data write. Do not describe the one/two-turn
model outcome as proven until those tests run with a stated approved budget.

Inherited Claude work was preserved: five local commits (`e9d4373`, `0d2e0f1`,
`6852406`, `1176c0c`, `898637c`) plus six modified tracked files. GitHub was
still at `7d1088c`. The inherited patch is backed up locally at
`artifacts/qa/assistant-overhaul/inherited.patch`; no reset or replacement was
used. Baseline: 554 passing tests before further changes.

## Implemented behavior

1. The chat is the only answer input. Preview questions are read-only. An
   exact excerpt inside a long message can resolve each question, while the
   matching facts are changed in that turn. Previously recorded answers travel
   separately from the current office message. Open questions do not block
   publication by themselves; missing required facts still do.
2. Operating rules use sourced facts, obey long office instructions, translate
   written text into all five locales and ask at most three genuine required
   questions. Payment terms and amenities are optional in shared validation,
   including manual editing. Missing terms omit their line; missing amenities
   omit their section. The office's answer wins over source material. Visible
   replies are plain text. No structured payment field was introduced.
3. Flatshow/NEXT catalogue assignments link drawings deterministically, without
   sending those drawings to the model. A new project preselects catalogue
   drawings (4 MB each) and the first eight eligible page photos. Edits do not
   preselect either. Number/block/area validation and access compatibility
   remain required. Existing numbered drawings are preserved using the public
   board's matching rule, including generic and block-prefix drawings; the
   inherited exact-block-only check could have replaced an existing choice.
   PDF/area drawings retain their existing confirmation rules.
4. The preview shows public-style project facts, missing required data with
   Georgian chat instructions, and missing translations. Confirmation and
   photo/number/access checks remain explicit office actions.
5. Conversation recovery removes the remaining implementation dead ends:
   - Expired/missing 24-hour image/PDF reading copies become notes. Existing
     extracted history/proposal remains; only an explicit send continues.
   - A free preflight precedes sharing/staging a new message. Matching SDK
     history preserves its cache. Missing/stale history is rebuilt from bounded
     office-visible words and the current proposal, with `get_draft` guidance.
     Original files are not transferred between devices.
   - Transcript mirrors carry Firestore's existing document revision. An older
     device cannot replace/truncate newer words. Opening a conversation does
     not mirror local history back to the server. A conflict restores the
     unsent message and does not count/claim/infer automatically.
   - Spending, calls, reserved unknown usage and closed-ledger state are never
     reset by recovery. Pending reads/cuts/checks refuse recovery. Conditional
     ledger writes retain concurrency protection.
   - After publication, a new explicit message freely completes any missing
     publication acknowledgement, then opens a fresh edit conversation for
     that same project. The published proposal/spending ledger remain closed.
     A known publication link survives a failed mirror or completion response.
   - The 25-call cap is retained. Its refusal now explains the preserved
     proposal and how to continue work in a new conversation. Conversation
     ceilings, hourly limits and no automatic paid retries are unchanged.

No new Firestore collection, stored field, rule or index is needed. The
revision is the existing REST document `updateTime`, not a new schema field.
Rules/indexes need no deployment. VIP privacy, price hiding, missing-apartment
preservation, publication transactions and existing drawing confirmations
remain enforced. `AGENTS.md` records the revised behavior.

## Free real source checks

Production readers listed, selected, downloaded and prepared public evidence
without any model or office account. NEXT included one real photo and one real
catalogue drawing download through signed owner selection and type/signature
checks. No upload or live conversation was created.

| Source | Real free result |
| --- | --- |
| NEXT Oriental | 192 apartment rows: 35 available, 5 reserved, 152 unavailable, 0 sold; 192 catalogue drawing assignments; 22 chosen drawings, 8 chosen photos; 37 listed files, 33 chosen |
| Alliance Highline | 50 available apartments, all USD source figures retained |
| OKTO project 17 | 464 available apartments across all pages/floor evidence; unknown prices retained |
| Silk Towers | Publisher's public brochure discovered and downloaded; PDF signature valid, 9,069,233 bytes, 45 pages; contents have not been read by a model |

Public links:

- https://flatshow.property/Tbilisi_Oriental
- https://next-property.com/next-oriental
- https://alliance.ge/ge/projects/alliance-highline/apartments
- https://oktogroup.ge/en/project/17/plan
- https://silkdevelopment.com/en/silk-tower

Evidence at `artifacts/qa/assistant-overhaul/`:
`real-public-sources.json/.txt`, `next-public.csv`, `alliance-public.csv`,
`okto-public.csv`, `silk-public-pdf.json/.txt`, and
`Silk Towers - public brochure.pdf`. Source check timestamp:
2026-10-17T10:18:26Z; PDF check: 2026-10-17T10:20:45Z.

Reproduce public reads with `scripts/check-assistant-overhaul-sources.mjs`
and `scripts/check-assistant-overhaul-pdf.mjs`, using
`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import
./tests/loader/register.mjs`. These scripts have no model, account or writer.

## Automated and browser verification

- `npm run build`: passed, including TypeScript and static project privacy
  scan (127 assets).
- `npm run lint`: passed, zero errors/warnings.
- `npm test`: **557 passed**, 100 suites, zero failures. Earlier session's
  intermittent picture-review failure did not recur in baseline/final runs.
- New regression coverage includes stale mirror rejection before writes,
  bounded history recovery, browser/server hash agreement, no model call from
  recovery, cache preservation, and exact spending/reservation/call retention.
  A pending read refuses recovery. Existing own drawings remain preserved.
- Real free Anthropic `count_tokens`: **14 tools accepted, 10,780 input
  tokens**. The standalone picture-check shape also passed; its maximum
  reservation was $0.402420 under the existing $0.50 ceiling. This is a quote,
  not spending. No generation or Files API upload occurred.

Logs: `build.txt`, `lint.txt`, `tests.txt`, `resume-tests.txt`, `schema.txt` in
the QA directory, plus `artifacts/qa/assistant-overhaul-check.txt` and
`assistant-overhaul-count.json` for schema evidence.

`scripts/qa-assistant-final.mjs` was updated to exercise the current contract
instead of the removed preview answer boxes. It uses the compiled panel and
real turn/dispatcher/client paths with mocked identity, model and all writers.
Unhandled external/API traffic fails closed. It verifies:

- a chat answer in a longer instruction records the exact excerpt and changes
  handover in the same turn;
- a fresh device without local history continues from shared words;
- a concurrent transcript change preserves the typed message and spending,
  and continues only after another explicit send;
- expiry remains visible and permits an explicit follow-up with a history
  note rather than a dead file reference;
- a published chat accepts an edit, with a new conversation id, same project,
  and the old spending ledger closed;
- missing facts, stale confirmation, picture questions, publication
  acknowledgement/reload, explicit spending increases, VIP upload access,
  deletion, retained spending and four-status guide counts still work.

Desktop/mobile screenshots at 1440/390 px were inspected. The conflict notice
and preserved composer text are visible together on a phone. Confirmation
controls fit the tested laptop viewports. There was no overflow/browser error.

Evidence: `browser/` (normal path) and `browser-completion/` (completion
response deliberately fails after a successful mocked publication), with
`founder-final-browser-result.json` and screenshots. Both passed. The latter
uses 13 mocked model calls and 2 mocked publication transactions, with
**0 paid calls, 0 live writes, 0 uploads**. The normal run preceded the final
acknowledgement refinements; the completion-failure run covers the final code.

## Release

Implementation commit **95d331ad460b2fb985dfcd78a5c5cc5196060284**, including the
five inherited commits, was committed and pushed before its Git-driven Vercel
production build. No working-tree deployment was used. Vercel reported
**Ready** for this exact SHA:

- Deployment: `dpl_MNY5Fauq7T2PZpGvxKBMKRD3SR4z`.
- Immutable URL: https://adressrealty-bdxnofhyt-erekle-bazanovis-projects.vercel.app
- Production alias: https://adressrealty.com
- Evidence: `vercel-release.json` (exact SHA) and `vercel-inspect.txt` in the
  QA directory.

The complete updated browser harness passed against the deployed production
panel at **2026-10-17T10:34:49Z**, still mocking identity, model and every
writer. Evidence: `production-browser.txt` and
`production/founder-final-browser-result.json` plus screenshots. It includes
13 mocked model calls, 2 mocked publication transactions, no overflow/browser
errors, and zero actual paid calls/live writes/uploads.

HTTP checks at **2026-10-17T10:34:23Z**: `/en` and `/admin/assistant` 200;
unauthenticated `rebase`, `share` and `turn` requests to the assistant route
401 before any model or office-store construction. Evidence:
`production-http.json`.

This release closeout is committed and pushed as a documentation-only
follow-up. No rules/index publishing or live project changes were made.

## Remaining approved-test boundary

Do not claim the brief's real founder gate has passed. It still requires
Erekle's explicit paid budget and permission for live test data: one real
founder-style run for NEXT, Alliance, OKTO and Silk, plus an edit. Record actual
spend, questions, human interventions, ready state, VIP-only publication and
cleanup. Back up before writes, use clearly named test slugs, and never alter
the existing public portfolio as a substitute for a test.

The next proposed action is one NEXT run on Erekle's account, using the two
public links above, a test-only VIP project (`qa-overhaul-next-20261017`,
refuse an occupied slug rather than overwrite it) and a maximum $4 conversation
budget. Ask explicit permission for the paid run and its temporary
conversation/uploads/VIP publication/deletion. This proposal is not approval.
Other paid runs remain unapproved. The public Silk brochure is already local;
ask a genuine missing publication fact only if its supplied material lacks it.
