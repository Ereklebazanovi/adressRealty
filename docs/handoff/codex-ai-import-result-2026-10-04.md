# Developer-package import implementation and verification

The panel now prepares mixed Excel/CSV, PDF and image packages locally,
estimates the maximum charge before approval, reads each selected part with
Opus 5.5 and reconciles the sourced results. It sends apartments into the
existing review, puts explicitly selected project facts into the form, and
uploads only drawings the broker has viewed and confirmed. Reading never
publishes a project or saves its board. Existing-board updates still compare
the captured board in the existing transaction; missing apartments require
keep or sold. The existing reader takes a plain, unambiguous workbook through
the free path.

## Spending and request boundaries

`ANTHROPIC_API_KEY` stays server-only. The route checks `verifyAdmin` before
reading a body or calling the official SDK. Free counting signs an approval
bound to the broker, exact input and expiry. Extraction and reconciliation
together reserve a maximum of $3. Atomic one-use claims and hourly counters
under `aiImportUsage/{uid}` prevent replay and parallel budget forks. They
store no package content and use the broker's credentials, not the VIP
service account. The limit is 30 paid requests per broker per hour.

Originals remain in the browser. PDFs are split into pages, large pages
rendered locally, and images resized and flattened on white. Each route body
is capped at 4,000,000 bytes. Selected parts are limited to 24; the dollar cap
can require smaller batches. The route streams progress, requests 300 seconds
and stops the SDK after 270 seconds, with no automatic retry. Enable Fluid
compute in Vercel: its Hobby maximum is 300 seconds, and its request limit is
4.5 MB. See [Vercel's function limits](https://vercel.com/docs/functions/limitations).
An interrupted call with no returned usage is shown as an unknown charge
with its reserved upper bound, never as a free read.

Both calls use structured output and the same cached system prompt.
Extraction uses medium effort, reconciliation high. A small record envelope
avoids the grammar-size error observed with a full nested schema. Every
decoded apartment, fact and drawing is then validated with the site's
ordinary parsers. Reconciliation cannot replace original apartment evidence
or add inferred drawing numbers. A printed label, matching apartment and
explicit broker confirmation are required before numbered drawings are kept.

## Usage ledger

Ten completed live calls used only the committed anonymised fixtures:
scanned price list, compressed/rotated phone table, brochure with no prices,
and a drawing with a printed apartment number. Two rounds each read four
files and reconciled once. Three earlier schema requests were rejected with
HTTP 400 before generation and returned no usage. Counting calls are free.

| Round | Fresh input | Output, including thinking | 5-minute cache writes | Cache reads | USD |
| --- | ---: | ---: | ---: | ---: | ---: |
| First | 8,211 | 6,576 | 1,612 | 6,448 | 0.1737136 |
| Second | 8,644 | 7,874 | 1,696 | 6,784 | 0.2018928 |
| Total | 16,855 | 14,450 | 3,308 | 13,232 | **0.3756064** |

Calculation: `(input × 4 + output × 20 + cache_write × 5 + cache_read × 0.20)
/ 1,000,000`, using returned usage, without per-call rounding. Rates are from
the [official Opus 5.5 model documentation](https://platform.claude.com/docs/en/models/opus-5-5/overview).
The second round correctly extracted both scan apartments, both phone-table
apartments, seven brochure facts without inventing a price, and drawing
number `7-02`. Prompt-cache reads were present after the first extraction.
No client document or API key is committed.

## Verification

- `npm test`: 327 tests pass, including 23 new AI import checks and four
  build-privacy regressions. These never
  call a paid endpoint; SDK/network responses are mocked.
- `npm run lint`: no errors or warnings.
- `npm run build`: production build and private-project static-asset scan
  pass. The existing Node module-type advisory
  is informational, not a build failure.
- Installed Microsoft Edge, controlled with Playwright, checked the actual
  panel components on desktop and a 390-pixel viewport. Anonymous access to
  the new-project page redirects to login; the real anonymous AI route
  returns 401. An isolated temporary QA page then checked UTF-8 Russian CSV
  on the free path, no save on upload, acknowledgement before apply, update
  diff with a missing apartment retained, free PDF estimation and cancellation,
  price/status questions, proposed facts initially unchecked, missing list,
  PDF.js local preview and drawing confirmation. Paid responses in this UI
  test were mocked. There were no page errors or horizontal mobile overflow.
  The temporary QA page and authentication override were removed.
  The final production build was also checked in Edge: real authentication,
  unauthenticated AI denial, traced PDF worker response, and 404 for the
  removed QA route all passed without page errors.
- Next.js and its ESLint config were updated from 16.3.5 to 16.3.8 after the
  dependency audit found the patched [next/og advisory](https://github.com/vercel/next.js/security/advisories/GHSA-vcvr-r3jv-pc5j).
  Vercel's first build compiled successfully but the old privacy scanner
  expected a standalone `vip.rsc` that the adapter did not emit. The scanner
  now uses the installed Next route-cache helper to locate adapter output,
  inventories every actual VIP artefact (including segmented RSC), keeps HTML
  mandatory for each locale, and tests leaks in HTML/RSC/browser assets.

The known-answer Boulevard acceptance is **pending**, not passed. The
workbook named in the handoff is absent at the supplied Desktop path; the
backup folder contains verification tools but no exported sheets. Automatic
approval review also rejected transmitting that client workbook to Anthropic
without specific approval. The public Drive listing was readable and contains
drawings/presentations at its root, but no price workbook there. No Boulevard paid extraction
has run. I could not sign into the real broker account, so authenticated
production AI calls, Cloudinary uploads and final project/board writes still
need the office's check.

## Try it in the panel

After the deployment finishes, sign in at `/admin/login`.

1. Open `/admin/projects/new`. In step **დეველოპერის ფაილები**, choose
   **საჯარო** or **VIP** before retaining any drawing. Drop Excel/CSV,
   PDF and images together using **ფაილების არჩევა ან აქ ჩამოგდება**.
2. Check file, sheet and page choices. Hidden sheets and template examples
   start excluded. Click **ფასის შეფასება და წაკითხვა**. An unambiguous
   workbook opens the free review directly. Otherwise read the maximum dollar
   charge and click **გაგრძელება** or **გაუქმება**. A package over $3 is
   refused; uncheck pages/files and process smaller batches.
3. Answer the price/status/source questions. Inspect the sourced facts,
   tick only those confirmed, and click
   **გადამოწმებული მონაცემებით ფორმის შევსება**. Review drawings with
   **ნახაზის ნახვა**, verify their printed labels and affected apartments,
   confirm and choose **ამ ნახაზის დატოვება და ფორმაში დამატება**.
   Do these before advancing with the apartment board.
4. Download **დეველოპერთან მოსათხოვი** if needed. Click
   **შედეგის შემოწმება**, inspect all apartments/errors, tick the review
   acknowledgement, then **მონახაზში გამოყენება და გაგრძელება**.
   Finish the remaining guide steps, translations and final publication
   acknowledgement. Only the final publish action creates the project/board.
5. For an update, open the existing project and expand
   **დეველოპერის ახალი ფაილები / საერთო ცვლილებები** in its apartment
   section. Follow the same preparation/review. For omitted apartments choose
   **დავტოვოთ არსებული მონაცემებით** or **მოვნიშნოთ გაყიდულად**,
   acknowledge and click **ცხრილის შენახვა**. Selected facts and drawings
   fill the project form separately; save that form when reviewed.

The new `aiImportUsage` rules were compiled and published to
`adressrealty-72be6` with `firebase deploy --only firestore:rules` on
2026-10-04. Released ruleset: `b0949f75-7271-4a0e-b650-9f61e38b32e8`.
No index changed, so indexes were not redeployed. No public lead/settings
field was added. Read-only checks after publication confirmed the public
board still returns 317 apartments (HTTP 200) and an anonymous read of AI
spending records is denied (HTTP 403). No locked AGENTS decision was changed.
