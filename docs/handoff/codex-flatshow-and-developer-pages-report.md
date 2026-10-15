# Flatshow and developer page attachments - implementation report

2026-10-15. Requested by Erekle. No paid inference or live data writes were authorized or performed.

## Source conversation

Read Emin's actual `assistantConversations/a520ff9d-1b01-4937-9074-bececc89b283`, named **NEXT Oriental**, and all seven message chunks, using read-only requests. Its last update was `2026-10-15T14:45:43.617042Z`. The initial request explicitly selected only AVAILABLE apartments, supplied eight attachments, and required office review before publication. The assistant had imported zero apartments and asked seven questions because it could not read the two page links. The later office answer confirmed the general 20% / 40% / 40% payment terms. No part of this conversation or its proposal was changed.

## Implemented

- `flatshow.property/<Name>` links resolve the publisher's complex UID and placement JSON. NEXT `*/apartments` embeds work too, including the current Cinema City document replacement endpoint and its literal `window.complexId`. No script execution or headless browser is used by the server.
- All apartment rows become an ordinary CSV attachment with number, floor, total/living/balcony area, total USD price, USD/m², layout, view, module status, house/section and drawing URL. The existing browser workbook preparation, source staging and proposal tools consume it. Leading zeros and hyphens survive.
- AVAILABLE, RESERVED, NOT AVAILABLE and explicit module SOLD map to the four existing statuses. The visitor-facing module status wins over the internal status: Oriental's internal SOLD / module NOT AVAILABLE rows are **unavailable**. The adapter includes every status; the office's instruction decides the proposed subset.
- Parking is excluded from apartment rows. A separate source/parking text attachment supplies total spaces across all statuses, area and price per space. Nonuniform figures are disclosed rather than collapsed to an invented minimum. Parking parsing now preserves hundredths, because rounding 13.75 to 13.8 made the existing strict tool refuse Oriental's actual figure. No new stored field was introduced.
- Each unique showfiles drawing is also offered in an optional, initially unchecked folder. URL associations do not prove printed apartment labels, and no drawing number is automatically confirmed. Unknown original sizes retain the existing conservative 80 MiB budget; the office can attach them separately.
- Allowlisted NEXT description pages become inert UTF-8 text attachments. `parse5` removes scripts, styles, navigation, hidden subtrees, forms and NEXT's shared Tilda menu/popup/promotional aliases. Publisher evidence is never treated as instructions.
- Prompt and `ask_office` guidance now request at most three questions per reply, limited to publication blockers. Optional inconsistent instalment arithmetic is omitted in favour of general prose and one explanatory line. Never-invent and office-confirmation rules remain in place.

## Boundaries

Only exact HTTPS publisher/API hosts are used; no arbitrary URLs, credentials or alternate ports. Every redirect is manual and rechecked, and each hop refuses private/reserved DNS results. Google/API credentials are never forwarded to publishers. Page reads have a 45-second deadline, 4 MB HTML / 6 MB placement JSON caps, bounded UTF-8 streams and 180 KB generated text caps. Unknown/malformed rows, ambiguous complexes and unsupported statuses fail the whole table rather than silently omit apartments.

Generated attachments use the existing ten-minute owner-bound HMAC tickets. On download the source is read again and its generated content hash must match the selected version. There is no temporary server store, new collection, rules change, automatic project write, new paid service or automatic inference retry. `GOOGLE_DRIVE_API_KEY` remains the existing server-only signing/configuration requirement. AGENTS was updated to describe the new adapters and precision; no locked rule was overridden.

## Proof

Real free reads through `listAttachmentLinks` -> signed selection -> `downloadGoogleFile` -> browser preparation:

| Source | Result |
| --- | --- |
| `https://flatshow.property/Tbilisi_Oriental#/` | 192 apartments: **35 available, 5 reserved, 152 unavailable**, no parking rows |
| Oriental parking | **60 total spaces, 13.75 m² each, $20,000 each**, all statuses counted |
| Oriental drawings | **22 unique optional originals**, initially unchecked |
| `https://next-property.com/next-oriental` | 13,734-byte visible-content text attachment containing the Mtkvari/Ortachala description |
| `https://next-property.com/cinema-city/apartments` | Real current embed resolved; 32,505-byte apartment CSV and 34 optional drawings |

The Oriental counts agree with `artifacts/downtown/oriental-excel.mjs` and its recorded placement response. Evidence: `artifacts/qa/flatshow-real-result.json`, `flatshow-embed-result.json`, and the generated CSV/text files. Free prompt/tool preflight: **14 tools accepted, 9,696 input tokens**, `artifacts/qa/flatshow-schema-check.json`. It used `count_tokens` only and sent no office history or files.

`scripts/qa-flatshow-emin.mjs` exercises Emin's **exact initial message** on the compiled screen with strict mocked identity, model, uploads and writers, using recorded publisher responses and synthetic photo/finance originals with the same eight filenames. The actual production link handler, ordinary source preparation, `runTurn` and strict proposal dispatcher run. Results:

- One picker selects the two Flatshow evidence files plus NEXT description; optional drawings remain unchecked.
- Eleven ordinary prepared sources reach the reading step. The CSV carries all 192 apartments; the mocked proposal selects the requested **35 available apartments** and exact parking figures.
- No drawing number is confirmed and no project is published.
- A second isolated conversation opens an existing-project edit with the **same pasted link**. Changing source apartment 509 to RESERVED produces a one-row merge and preserves the other 34 apartments.
- Desktop 1440 px and mobile 390 px screenshots were inspected. No horizontal overflow or browser errors.
- Five mocked model responses, **zero paid calls, zero live writes**. Evidence: `artifacts/qa/flatshow-emin-browser.json` and `flatshow-emin-*.png`.

This verifies attachment delivery and the proposal path with a mocked model. It does not claim that a real paid model response was tested; that remains subject to Erekle's explicit yes, in a separate test conversation, never Emin's own.

## Release

- `npm run build`: passed, including the static-project privacy scan (127 assets).
- `npm run lint`: passed.
- `npm test`: **524/524 passed** across 100 suites.
- Gate logs: `artifacts/qa/flatshow-{build,lint,test}.txt`.
- Deployed to **https://adressrealty.com** after the gates. Deployment
  `dpl_DAcpUzW8jdhTdcnQQMeRxJhjBX1m`, immutable URL
  `https://adressrealty-iuqouu0pi-erekle-bazanovis-projects.vercel.app`,
  Vercel state **READY**, production alias assigned. The installed CLI 44.7.3
  was refused by Vercel before deployment; temporary `npx vercel@latest`
  (64.2.0) completed it without changing the global installation.
- Repeated the exact-message and same-link refresh browser QA against the
  **deployed production panel**, still using strict mocked identity, publisher
  relay, model, uploads and all writers. Same successful result: 35 selected
  apartments, exact parking, one changed status and 34 preserved rows, no
  browser errors or overflow at 390/1440 px. The deployed picker and text
  attachment preparation were exercised. This is not an authenticated live
  production model or data-write test.
- Production HTTP checks at `2026-10-15T15:27:00Z`: `/en` and
  `/admin/assistant` returned 200; an unauthenticated list request to
  `/api/admin/assistant/links` returned 401 before reading a publisher.
- Release evidence: `artifacts/qa/flatshow-deploy-current.txt`,
  `flatshow-production-smoke.json`, `flatshow-emin-browser.json` (production)
  and `flatshow-emin-local-browser.json` (local).
- Firestore rules/indexes need no publication for this change.
