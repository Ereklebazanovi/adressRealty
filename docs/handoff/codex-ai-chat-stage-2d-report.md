# Stage 2d Parts A/C review (2026-10-07)

Parts A and C are implemented. [Part B design](codex-ai-chat-stage-2d-design.md)
is ready for Claude's review; Part B implementation is stopped. It recommends
local cuts and uploading only selected pictures rather than publicly exposing
whole PDF pages. There is no crop tool, PDF-page Cloudinary upload, new media
manifest or automatic picture extraction in this commit.

No paid model call, live write, real upload, deployment or push was performed.
All model, identity, upload and publication operations in browser QA are mocked.
The local PDF inspection reads the supplied files without network access.

## Coverage

- The existing `set_project_facts` accepts `parking` (spaces, area per space,
  USD price per space), or null to remove it. The existing parser rejects
  invalid or lossy proposals. Summaries include parking; preview facts show it.
- The existing `set_plan_names` accepts validated `PlanBadge` values. Omitted
  badges survive a name/picture change. Unknown badges and duplicate/lossy
  values are refused. Stable plan IDs and the exact twelve tools remain.
- An unset market rate uses `projectFromImportedBoard`'s available, priced
  apartment minimum, rounded in the same way. Successive apartment batches
  recompute that suggestion. Opening an existing edit also suggests a missing
  rate, so a pictures-only edit can repair Cinema City's card; the edit diff
  shows it and the base remains exact. Explicit office rates, including zero for price
  on request, survive later batches. Existing positive rates survive edits.
  The guide's floor-count guess is not imported into this chat behavior.
- Selecting a main photo removes its duplicate from the proposed gallery;
  subsequent additions cannot reinsert it. Public conversion also filters the
  main photo from legacy galleries without writing those documents.
- Preview details include badges, parking and the market rate. Motion remains
  outside the tools and existing edit motion/loop/film stay unchanged.

## First-run behavior

Work fills a compact list with completed reading/validation entries and a
current activity, elapsed `m:ss`, and “ჩვეულებრივ 1-3 წუთს გრძელდება”.
It has no counters or invented percentage. Apartment checks become complete
only after successful validation; large packages group reading activity rather
than showing hundreds of pages. Continuations show the summarizing activity.
Motion respects reduced motion and interruption/paid checkpoint behavior stays.

`OFFICE_RULES` holds the five office defaults, plus the instruction to keep
asking about real contradictions: total area including balcony; not available
or grey apartments on floors explicitly on sale are sold; turnkey handover
when two dates exist; general payment prose when developer figures disagree;
street when district is unknown. These constants are separate from uploaded
evidence and can later be supplied by panel settings. Missing floors, unusual
prices, missing quarters and unread coverage still require an answer.

Replies remove exact repeated questions even with different list numbers.
Appending recorded questions checks normalized visible wording. Duplicate
question records are refused with the existing ID, preserving answers.
Publication blockers deduplicate after combining facts, questions and drawing
confirmation. Browser QA deliberately supplies a repeated model question and
verifies it appears once.

Board chips follow the same stored plan order as the public cards, regardless
of apartment row order. That preserves the broker's bedroom/area presentation
and stable plan IDs. Unmatched groups follow by minimum area and natural name.
The code has no separate bedroom field; it does not guess typology from an
arbitrary residence name or reorder the cards' selection indices.

## PDF savings measured locally

Assistant preparation inspects PDF text and drawing operations. Content-complete
text pages become coordinate-bearing text with original page identity and
rotation. Photos, scans, shading, dense plans and potentially colored/vector
tables retain their visual source. Failed inspection and oversized text fall
back to sight. The older AI import retains its existing preparation default.
No extra classifier/model call is made, and no visual page is sent a second
time as a separate text copy.

| Local file | Pages | Visual | Text |
| --- | ---: | ---: | --- |
| Cinema City Price List.pdf | 2 | 2 | 0 |
| Cinema City - Presentation - ENG.pdf | 21 | 20 | Page 21 |
| Brochure. Cinema City by NEXT.pdf | 18 | 18 | 0 |

Presentation page 21 changes from **50,268 PDF bytes to 872 text bytes**,
a **98.3% reduction for that page**. Forty of the forty-one pages still need
sight: both price-list pages contain plans; presentation pages contain images;
the brochure is entirely scanned. This is a modest package saving, not a claim
that its pictures can be omitted. The 89,708,766-byte brochure exceeds the
unchanged 80 MiB individual-file limit, so its 18 pages were classified locally
for measurement; importing that entire original still requires splitting it.

The existing per-file reservation estimate is 6,000 tokens. Replacing one
visual part with approximately 218 text tokens (`characters / 4`, not a provider
count) changes the price-list plus presentation evidence estimate from 138,000
to 132,218 tokens, about **4.19%**. Including the brochure's hypothetical split
pages would change 246,000 to 240,218, about 2.35%. Nominal fresh-input saving
is about **$0.023**, or **$0.046** for an
hour-cache write, before reservation margin. Actual paid usage was not measured.

Reproduce free local inspection:

```sh
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./tests/loader/register.mjs scripts/inspect-assistant-pdfs.mjs
```

Results stay local in `artifacts/qa/assistant-2d-pdf-savings.json` and
`assistant-2d-pdf-inspection.json`. Full-page renders were inspected to verify
the text contact page and visual price-list page. Apartment 401 and Petite
Studio crop checks belong to Part B after approval and were not implemented.

## Sitemap diagnosis and fix

The previous compiled sitemap was a static metadata route with a **3,600-second
ISR response**, separate from the grid. Its cache tags did already include
`site-projects`, so tags were intended to refresh it; the exact production
invalidation failure cannot be established from local mocks. There was no
explicit sitemap path invalidation.

The sitemap now renders on request and calls the existing public reader with
`fresh: true`, removing both the cached XML and cached project-list dependency.
The authenticated refresh also explicitly invalidates `/sitemap.xml`. The
compiled sitemap is absent from static prerender entries. Mocked requests show
an initially absent project, its next-request appearance in all five locales
with the full alternate set, and disappearance after removal. The query remains
public only; no VIP identity or service-account write is introduced. A crawler
now performs a fresh public project read, a small cost for reliable discovery.

## Rules and review gate

Changed rule path: **`projectDrafts/{draftId}`**, accepting the optional boolean
`marketRateSet`. It distinguishes explicit zero from the initial suggestion;
older drafts without it still parse. No new rule path, collection or index.
Existing owner, immutable edit-base and confirmation checks stay.

Publish this rule change after review, before using the new draft metadata:

```sh
firebase deploy --only firestore:rules
```

The command was not run. Rules were checked structurally and through mocked
storage operations; they were not deployed or exercised against live Firebase.

## Validation and screenshots

`npm run build`, `npm run lint`, and `npm test` pass: **432 tests**. Production
build checks 127 static assets for repository project leaks. Additional checks
cover parking/badges and refusals, rate provenance and batches, main/gallery
deduplication, question/blocker deduplication, chip ordering, actual local PDF
preparation, work completion versus invalid rows, and fresh sitemap discovery.

Compiled browser QA passes with nine mocked model responses, two mocked
publication/apply transactions and eighteen screenshots. The screenshot
project uses the checked Acres fixture under the Cinema City name, not an
extraction of the real Cinema City package. Type pictures use the existing
uploaded-image path with intercepted image bytes, **not Part B PDF cuts**.
The existing guide, board editing, old AI import, spending controls, Files API
cleanup and `maxDuration = 300` remain independent.

```sh
npm run start -- -p 3100
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./tests/loader/register.mjs scripts/qa-assistant.mjs
```

| State | Desktop | Phone |
| --- | --- | --- |
| Working list | [1440px](../../artifacts/qa/assistant-2d-working-1440.png) | [390px](../../artifacts/qa/assistant-2d-working-390.png) |
| Type pictures | [1440px](../../artifacts/qa/assistant-2d-type-pictures-1440.png) | [390px](../../artifacts/qa/assistant-2d-type-pictures-390.png) |
| New preview | [1440px](../../artifacts/qa/assistant-2d-new-preview-1440.png) | [390px](../../artifacts/qa/assistant-2d-new-preview-390.png) |
| Edit preview | [1440px](../../artifacts/qa/assistant-2d-edit-preview-1440.png) | [390px](../../artifacts/qa/assistant-2d-edit-preview-390.png) |

The remaining empty/files/blocked/delete/ceiling screenshots and assertion
record are in the ignored local `artifacts/qa/` directory. No locked rule was
broken. Claude reviews the design and screenshots before any push or paid edit.
