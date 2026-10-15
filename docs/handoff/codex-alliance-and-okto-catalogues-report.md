# Alliance and OKTO catalogue adapters (2026-10-16)

## Result

Pasting an Alliance project/apartments link or an OKTO project/plan link in
`/admin/assistant` now offers an ordinary apartment CSV and source-notes text
attachment. Existing attachment selection, local preparation and proposal
review apply. The readers do not create a project, change availability,
confirm a drawing or upload anything.

Implemented isolated `alliance-pages.ts` and `okto-pages.ts` beside the existing
publisher adapters, with a small shared `catalogue-table.ts` envelope. CSV
columns preserve number, block, floor, total area, USD total, separate discount
total, USD/m2, layout, normalized status, original status and originally
displayed block. Missing prices remain unknown. Pasted filters/page selections
are intentionally replaced by the complete published project catalogue; source
notes state this and that missing apartments prove no sale.

No prompt/tool schema, Firestore collection/rule/index, price-visibility rule,
publication confirmation or drawing-confirmation behavior changed. No paid
model call, live office-data write or upload was made.

## Real public reads

Free anonymous reads through the real signed listing, selection, download and
ordinary CSV preparation path completed at **2026-10-15T22:02:20Z**
(2026-10-16 in Tbilisi). Counts describe the published catalogue, not all
historical apartments in a development.

| Source | Available | Reserved | Sold | Unavailable | Scope |
| --- | ---: | ---: | ---: | ---: | --- |
| Alliance Highline | 50 | 0 | 0 | 0 | Published block C, terminating empty API page checked |
| OKTO project 17 | 464 | 0 | 0 | 0 | All 26 list pages, matched to 27 published floor plans in A and B |

Evidence: `artifacts/qa/alliance-okto/real-proof.json`,
`recorded-responses.json`, `alliance-apartments.csv`, `okto-apartments.csv`.
Reproduce with `node --import ./tests/loader/register.mjs
scripts/check-alliance-okto-real.mjs` (public reads only). The real list and
CSV download took about 3.5 seconds for Alliance and 10.1 seconds for OKTO.

### Alliance contract and currency

Inspected real browser requests before implementation. The public catalogue
uses JSON POST reads on `alliance.ge/source/api/view/dev/`: `getProjects`,
`getBlocks`, `getTypes`, `getFlats`. JSON content type and `lang: en` suffice;
no cookie, XSRF token, authorization or API key is needed. `main/getapikey`
serves the browser's Google Maps setup, not catalogue authorization, and the
reader never calls it. Only the four constructed read endpoints are allowed.

Highline has project id 20 and published block C id 29. Types currently ignore
the project filter and return the whole roughly 6 MB library; apartments join
their exact type ids after project/block validation and area agreement. Flats
are paginated until an empty page, with duplicate and incomplete-read refusal.
The observed `active` label means available. Explicit reserved/sold/not
available labels have ordinary semantic mappings; ambiguous labels such as
inactive/closed refuse the entire read rather than guessing.

API `price`, `discount_price` and `price_m2` are **already USD**. The UI
multiplies USD/m2 by its exchange rate for GEL and floors the displayed
rate-times-area total. API totals can differ from the USD display by one dollar
through rounding; the CSV preserves the API total and explains the difference.
No exchange-rate conversion is applied. Discounts remain a separate column.

Visually checked the public USD list against the CSV:

| Apartment | Block / floor | Area | Public USD display | API / CSV total USD |
| --- | --- | ---: | ---: | ---: |
| 1103 | C / 11 | 32.05 m2 | 216,337 | 216,338 |
| 907 | C / 9 | 32.6 m2 | 220,050 | 220,050 |
| 908 | C / 9 | 33.65 m2 | 227,137 | 227,138 |

Evidence: `alliance-public-usd.png/.txt` in the same QA directory.
Source labels/layout names are preserved, including the
publisher's mixed-language layout names.

### OKTO pagination, blocks and explicit statuses

The public page advertises AJAX JSON filtering. Anonymous requests with its
JSON and X-Requested-With headers still return HTML; browser filtering did not
expose a working alternative JSON endpoint. The reader therefore parses the
working server-rendered HTML without executing publisher JavaScript. It reads
all 26 pages (18 cards per page, 14 on the last).

The catalogue includes both A and B, although its card template prints
**Block A and project 17 even for B apartments**. The final apartment id in
each card URL is stable: match it to a floor polygon, then use that floor's
explicit block/floor link. Number, floor and area must agree. The original
misleading card block remains in the `source displayed block` column.

Every listed apartment is checked against the floor's explicit `data-status`:
0 = Available, 1 = Sold, 2 = Book (reserved), as the publisher's tooltip code
defines. Check icons and colors never decide status. Per-block/floor available
counts must also agree with `FLOORS_DATA` across every page. Unknown codes,
missing/changed/repeated pages, mismatches or ambiguous evidence refuse the
whole read. Unlisted sold/reserved apartments are not reconstructed from gaps.

Visually checked A/1101 (floor 11, 56.7 m2), A/1108 (floor 11, 55.4 m2),
A/1109 (floor 11, 31.5 m2), and B/1601 (floor 16, 58 m2, explicitly Available
in its floor tooltip). B/1601's list card incorrectly says A, retained as source
evidence; the CSV correctly says B. The public list supplies no prices, so all
464 price/discount cells stay unknown. Evidence includes
`okto-public-first-rows.png` and `okto-public-block-b.png/.txt`.

## Boundaries and failures

Both readers retain HTTPS, fixed host allowlists, public DNS checks before
every request, manual redirects, omitted credentials and no-store reads.
The shared transport now accepts a trusted fixed POST-read description;
POST redirects are refused instead of replaying a body to another path.
No publisher request headers or bodies come from pasted query parameters.

Alliance is bounded to 32 page requests, 1,500 apartments, 8 MB for types,
2 MB for other responses, 16 MB aggregate and 45 seconds. OKTO is bounded to
80 list pages, 200 declared floors, 100 cards/polygons per response, 500 KB per
HTML response, 12 MB aggregate and 45 seconds, in batches of four requests.
The shared CSV/source envelope retains the existing 180 KB per-file cap.
Malformed identities, duplicate rows, unsafe formula labels and invalid
numeric values refuse the table.

Unreadable/changed sources use the existing Georgian refusal asking for a
price-list file or board screenshot with its color legend. The picker closes
normally and the conversation remains usable. Selection remains owner-signed,
expires normally and regenerates/hash-checks the source before attachment.

## Verification

- `npm run build`: passed, including static-project privacy scan (127 assets).
- `npm run lint`: passed with zero errors/warnings.
- `npx tsc --noEmit`: passed.
- `npm test`: **545 passed**, 100 suites, zero failures.
- Nine new offline fixture tests cover real joins/currency/pagination/block
  correction, statuses, separate discounts, unknown prices, leading zeros,
  duplicate/cross-project/malformed records, changed/missing evidence,
  private DNS, redirects, MIME/size caps, owner/expiry and regeneration hashes.
- Recorded test fixtures retain relevant public records and HTML/SVG evidence;
  unrelated page chrome and drawing geometry are removed. No test network.
- No prompt/schema changed, so no model schema request was necessary.

Browser QA used the compiled panel and real link route, CSV preparation and
turn processing with mocked identity/model and every writer. Unknown API or
external requests fail the harness. One pasted Alliance project link produced
50 rows; one OKTO page-2 link produced all 464 rows in A and B, all unknown
prices. A source-503 case showed the plain refusal and sending still worked.
All three model responses were local mocks. Desktop 1440 px and mobile 390 px
screenshots were inspected without overflow or browser errors.

Evidence: `artifacts/qa/alliance-okto/browser-proof.json`, `browser-*.png`,
`artifacts/qa/alliance-okto-browser.txt`, and
`artifacts/qa/alliance-okto-{build,lint,test,types}.txt`.
Reproduce browser QA with a compiled server running and
`node --import ./tests/loader/register.mjs scripts/qa-alliance-okto.mjs`;
`ASSISTANT_QA_BASE` selects an existing deployment while retaining all mocks.

## Release

Implementation commit **ca28fc670a9cb2a0a1265822c18cf9f1aff323ab** was committed
and pushed to `origin/main` before Vercel's Git-driven production deployment.
No working-tree deployment was used. Vercel reported **Ready** for that exact
Git SHA:

- Deployment: `dpl_65aqHBfziq2hDG4riKnfmfSi7ZLH`.
- Immutable URL: https://adressrealty-c4haa4ubs-erekle-bazanovis-projects.vercel.app
- Production alias: https://adressrealty.com
- Readiness evidence: `artifacts/qa/alliance-okto-vercel-release.json` and
  `alliance-okto-vercel-inspect.txt`.
- Repeated the three-response browser QA against the deployed production panel
  at **2026-10-15T22:18:45Z**, with identity, source relay, model and every
  writer still mocked. Both catalogues and the recoverable source refusal
  passed, with zero browser errors and no overflow at 1440/390 px.
  Evidence: `artifacts/qa/alliance-okto-production-browser.txt` and
  `artifacts/qa/alliance-okto/browser-proof.json` (production base).
- HTTP checks at **2026-10-15T22:18:10Z**: `/en` and `/admin/assistant` returned
  200; unauthenticated link-list requests for each publisher returned 401
  before any source read. Evidence: `alliance-okto/production-http.json`.

This release closeout is committed and pushed as a documentation-only
follow-up. Firestore rules/indexes need no publishing. The unrelated
pre-existing change in `artifacts/qa/stage-2e-standalone-check.txt` remains
untouched and uncommitted. Paid calls, live office-data writes and uploads: 0.
