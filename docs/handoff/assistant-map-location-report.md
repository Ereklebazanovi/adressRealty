# NEXT Oriental map location and assistant follow-up

2026-10-19. The user explicitly approved correcting NEXT Oriental's map field
and asked that the assistant handle precise locations too. No paid model call
was authorized or made.

## Cause and approved live correction

The published project and the original assistant proposal both contained
`mapQuery: "Ortachala, Tbilisi, Georgia"`. The component treated every nonempty
query as a building pin, zoomed to 16 and hid its approximate-location caption.
Cinema City's existing field, by comparison, is a complete street address.

One field on `projects/next-oriental` was changed to
`8 Vakhtang Gorgasali Street, Tbilisi, Georgia`, based on the project's
[public address](https://korter.ge/tbilisi-oriental-by-next-tbilisi).
The source also explicitly pairs that address and project name with coordinates
`41.68156176, 44.82594467` in its structured data.

The write used a freshly read `currentDocument.updateTime` precondition and a
`mapQuery`-only field mask. A full local backup preceded it; a subsequent read
verified every other stored field unchanged. No board, assistant conversation,
draft, upload, spending record, rule, index or secret was changed.

Local evidence is under ignored `artifacts/qa/oriental-map/`:
`approved-before.json`, `approved-after.json`, `approved-result.json` and
`korter-reader.txt`. These backups are intentionally not committed.

## Assistant and display behavior

- The source reader keeps explicit place address/coordinates from inert
  JSON-LD, and Google map query attributes, as labelled untrusted evidence.
  It makes no additional map/API request and executes no publisher script.
  Organization metadata, navigation/footer locations and viewport-only map
  centres are excluded. Candidate count, traversal, JSON and final text stay
  bounded; the generated attachment retains the ordinary owner/hash checks.
- Instructions and the tool schema require this building's source-backed
  address, coordinates or Plus Code, distinguish it from sales offices, and
  preserve existing edit pins unless correcting them from evidence.
- A proposal containing only the project's district/city/country is refused
  atomically. Existing broad queries also render with the public approximate
  caption and wider zoom. An unrelated edit preserves its existing field.
- The folded preview shows the proposed map location, or an explicit
  approximate-location line. Missing exact location remains optional and
  adds no publication blocker or extra office question.

The assistant uses supplied attachments and office words. This change does
not add autonomous web search, a geocoding subscription, or permission for it
to publish. A new project whose sources contain only a district remains
visibly approximate until the office supplies a precise location.

## Verification

- `npm run build` passed, including TypeScript and the 127-asset privacy scan.
- `npm run lint` passed without warnings or errors.
- `npm test`: 563 passed, zero failed (100 suites).
- Focused regression run: 41 passed. Coverage includes five-language broad
  queries, exact addresses/coordinates, atomic refusal, edit preservation,
  preview values, inert metadata extraction, no map fetch, ignored offices
  and viewport centres, and changed hidden coordinates invalidating a ticket.
- A free live read through the ordinary public-page reader recovered the
  project's exact address and coordinates. The ordinary proposal validator
  accepted the approved address. This tests the reader and proposal boundary;
  it is not a live-model behavior claim.
- The compiled public page passed in all five locales. Desktop (1440 px)
  and phone (390 px) screenshots show the pin for Gorgasali 8; there was no
  horizontal overflow or browser exception. Google's anonymous map/places
  reads were allowed; office/model writes were blocked. Evidence:
  `artifacts/qa/oriental-map/local/result.json` and `map-*.png`.

Browser and deployment evidence is recorded locally alongside these checks.
Commit and push precede deployment; no working-tree deployment is used.
