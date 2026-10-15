# Public developer pages and large Sheets - implementation report

2026-10-15. Requested by Erekle. Read AGENTS.md in full, the brief and the
previous Flatshow report before editing. No paid model call, live office data
write, upload or Firestore rules/index deployment was performed.

## Result

- Public HTTPS developer pages now enter the ordinary attachment picker,
  including query-string URLs. `developer-pages.ts` reads bounded inert HTML
  and produces visible page text named from the title and host. Existing
  Google, showfiles, Flatshow and NEXT embed adapters retain their paths.
- The generic path accepts HTML only, at most 4,000,000 bytes and 45 seconds.
  Every redirect checks HTTPS, credentials, port and every resolved IPv4/IPv6
  address. Private/reserved addresses and mixed public/private DNS answers
  are refused. No cookies, authentication, publisher scripts, frames or
  linked resources are used. DNS remains refusal-only, not pinned, as decided
  previously. The DNS lookup itself is now covered by the deadline.
- Scripts, styles, navigation, headers/footers, forms and hidden subtrees are
  omitted. Generated text retains the existing 180,000-byte cap. Ordinary
  descriptive prose is accepted without pretending it is a complete board.
  An empty app or catalogue with no apartment-like content receives a plain
  Georgian request for the price file or a board screenshot with its colour
  legend. Numeric filter ranges alone do not count as apartment evidence.
- The existing owner-bound ten-minute HMAC tickets and content-hash check
  apply to generic pages too. Download regenerates the source and refuses a
  changed version. No new temporary server store or collection was added.
- Only a Google API `exportSizeLimitExceeded` refusal enables one free public
  XLSX attempt at `docs.google.com/spreadsheets/d/<id>/export?format=xlsx`.
  Only `doc-<shard>-<shard>-sheets.googleusercontent.com` redirect hosts are
  added, through a separate transport that forwards no API key/resource-key
  headers/cookies. Each hop checks public DNS. Workbook MIME, PK signature,
  complete stream and the existing **8 MiB** cap remain enforced. Other API
  permission, configuration, quota and version failures never fall back.
  Failed fallback downloads retain the existing plain export message.
- Video instructions now consistently name Erekle and ask the office to send
  him the link, without follow-up video questions. Dropped-video and Drive
  picker refusals use the same line. Help mentions public developer pages
  and Google Sheets. Existing motion remains a developer step.

AGENTS.md records the user's requested widening of the previous NEXT-only
allowlist decision, the export boundary and video wording. Palette, typefaces,
publication confirmation, status vocabulary and live write boundaries remain
unchanged. There is no new per-platform adapter.

## Real free evidence and its limits

`scripts/check-public-links-real.mjs` reproduces these reads with real HTTP,
public DNS and the production signed attachment/download boundary. Evidence:
`artifacts/qa/public-links/real-proof.json` and `public-links-real.txt`.

| Source | Observed result |
| --- | --- |
| [Archi Universe](https://archi.ge/en/complex/archi-universe) | 3,709-byte visible-text attachment, selected and hash-checked on download |
| [Gumbati apartment catalogue](https://gumbatiholding.ge/en/apartments) | HTML returns 200, but contains filters rather than apartment records; plain Georgian catalogue refusal |
| [Criticality score, public top 100K repositories](https://docs.google.com/spreadsheets/d/1uahUIUa82J6WetAqtxCM_qgH-YJOagH84AFniIhlAbg/edit) | **Real API 403 exportSizeLimitExceeded**, real public-export 307, real `doc-0c-34-sheets.googleusercontent.com` 200; stream cancelled after 8,391,951 observed bytes because it exceeds 8 MiB |
| [Public 100K-row test users](https://docs.google.com/spreadsheets/d/1yPr_eutYWxUZX5ZhygvaMwi15aLVsjWNs275kQI4Q9A/edit) | Actual public-export XLSX, 1,770,927 bytes, PK signature, **100,000 rows** parsed locally; ordinary owner selection/download completes |

The last positive case injects **only** the API size-refusal response to enter
the fallback; its metadata, public export, redirect, DNS and downloaded XLSX
are real. The natural refusal and real public fallback are proved by the
Criticality sheet, which correctly fails our retained size cap. This does
**not** claim a naturally size-refused Sheet completed under 8 MiB. Several
other public large Sheets exported normally through the API. No test source
was created or modified. The brief's existing workbook cap was not increased
to make a test pass, and large inputs still face existing preparation/context
limits after download.

The 100K source was discovered from its author's public
[test-user generator](https://gist.github.com/mike-myers-tob/1f30c1f0ba994b31d9f7c3cd40bf50ee).
The naturally oversized source was published in the
[OpenSSF working-group thread](https://groups.google.com/g/wg-securing-critical-projects/c/QzvvmgtncOU/m/gpEjfwk_AwAJ).
Google documents the API's [10 MB export limit](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/export).

## Browser and automated checks

`scripts/qa-public-links.mjs` runs the compiled panel, actual link HTTP handler,
browser file preparation and `runTurn`, with strict mocked identity, model and
all writers. Public HTML is recorded from the real reads; a separate synthetic
240-apartment workbook tests the ordinary chat path.

- Generic page and Sheets pasted together, picker selects two ordinary files.
- API size refusal takes the public-export redirect and attaches the workbook.
- The description and all 240 apartment rows reach the mock model. Consumed
  source URLs become filenames in the office message.
- Video request produces the Erekle/link line, with no video questions.
- Real catalogue HTML produces the plain refusal; closing it, attaching a
  workbook and sending succeeds. The refused URL does not reach the model.
- Fallback failure retains the export message; a manual attachment can still
  be sent after closing the picker. No frozen send or empty board is claimed.
- Four mocked model responses, zero paid calls/live writes. Screenshots at
  1440 and 390 px were inspected, with no overflow or browser errors.

Evidence: `artifacts/qa/public-links/browser-proof.json`, `browser-*.png` and
`artifacts/qa/public-links-browser.txt`. The first QA iterations needed text
locator corrections because the first reply includes a file-expiry note and
the help dialog repeats the video line; no product workaround was introduced.

- `npm run build`: passed, including static-project privacy scan (127 assets).
- `npm run lint`: passed.
- `npm test`: **536 passed**, zero failures, 100 suites.
- Free final `count_tokens` schema check: **14 tools accepted, 9,772 input
  tokens**, zero generation/uploads/data writes. Local evidence remains in
  `artifacts/qa/flatshow-schema-check.json` (the existing checker output name).
- New tests cover generic URL routing, extraction, catalogue refusals, private
  and reserved IPs, mixed DNS, redirects and loops, MIME/byte/text/deadline
  caps, owner/expiry/hash checks, Sheet fallback success/refusal/host restrictions,
  signature/size/truncation checks and no fallback on other API errors.

Gate logs: `artifacts/qa/public-links-{build,lint,test}.txt`.

## Release

Implementation commit **66339d70ab932da45bce898c3089d5078f73bcc6** was committed
and pushed to `origin/main` before Vercel started its Git-driven production
build. No working-tree deployment was used. Vercel reported **Ready** for that
exact Git commit:

- Deployment: `dpl_BowKZuFTNYyy7NBMjJEJtsZp3QmB`.
- Immutable URL: https://adressrealty-m8s162onh-erekle-bazanovis-projects.vercel.app
- Production alias: https://adressrealty.com
- Readiness evidence: `artifacts/qa/public-links-vercel-inspect.txt` and
  `public-links-vercel-release.json` (including the exact Git SHA).
- Repeated the full four-response browser QA against the deployed production
  panel at `2026-10-15T16:38:27Z`, still strictly mocking identity, source relay,
  model and every writer. All cases passed, no browser errors or overflow.
  Evidence: `artifacts/qa/public-links-production-browser.txt` and
  `artifacts/qa/public-links/browser-proof.json` (base is the production alias).
- Live HTTP checks at `2026-10-15T16:38:48Z`: `/en` and `/admin/assistant` 200;
  unauthenticated `/api/admin/assistant/links` 401 before any publisher read.
  Evidence: `artifacts/qa/public-links/production-http.json`.

This closeout is committed and pushed as a documentation-only follow-up.
Firestore rules/indexes need no publishing. The pre-existing unrelated change
to `artifacts/qa/stage-2e-standalone-check.txt` was left untouched and uncommitted.
