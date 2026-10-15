# Codex brief: Alliance and OKTO apartment catalogues (2026-10-16)

Read `AGENTS.md` in full first, then your two previous reports
(`codex-flatshow-and-developer-pages-report.md`,
`codex-any-developer-page-and-large-sheets-report.md`). Reply to the user
(Erekle) only in Georgian, short, one step at a time. Code, commits and this
folder stay English. **Commit and push before every deploy** (Vercel builds
from git).

## Why
Emin named the agency's developers: NEXT, Alliance, Silk Towers Batumi, OKTO
Group. Claude probed their public sites (free, read-only) on 2026-10-15:
- NEXT: flatshow, already supported.
- Silk Towers (silkdevelopment.com/en/silk-tower): no public apartment list,
  only brochure and "Get Offer"; the office will bring PDFs, already
  supported. No work.
- **Alliance** (alliance.ge): apartments pages like
  `https://alliance.ge/ge/projects/alliance-highline/apartments` load public
  JSON from `https://alliance.ge/source/api/view/dev/getFlats` (fields seen:
  `id, title` = apartment number, `block_id, type_id, floor, status`
  ("active"...), `price, discount_price, price_m2`...),
  `.../dev/getProjects` (slug, title), `.../dev/getFloors`, `.../dev/getTypes`
  (6 MB; layout names/areas) and `.../main/getapikey`. Inspect the real
  requests (method, parameters, headers, whether the key is needed) in a
  browser first; Claude only saw them from the page.
- **OKTO** (oktogroup.ge): `https://oktogroup.ge/en/project/17/plan` is a
  server-rendered, filterable list paginated `?page=1..26` (Block A/B,
  floors, Available/Sold, studio/one bedroom, 20-120 m2). Check whether a JSON
  endpoint sits behind it before scraping HTML.
Probe scripts: `artifacts/downtown/dev-probe.mjs`, `dev-probe2.mjs`
(results in `dev-probe*.json`).

## The work
1. **Alliance adapter**: a pasted Alliance project or apartments link becomes
   the same apartment-table attachment flatshow produces (number, block,
   floor, total area, USD price, discount price if present, layout name,
   status mapped to available / reserved / sold / unavailable with the
   source label kept). Map statuses from Alliance's real vocabulary; ask the
   user only if a label is genuinely ambiguous.
2. **OKTO adapter**: a pasted OKTO project/plan link reads every page (or the
   JSON behind it) into the same table, bounded (page count and size caps).
3. Both as small isolated modules beside the flatshow one, with the existing
   link protections (HTTPS, public DNS per hop, manual redirects, caps, no
   credentials) and host allowlists for their API hosts.
4. If a site changes and the adapter cannot read it, say so plainly in
   Georgian with the fallback (price list file or a board screenshot with its
   legend). Never a stuck chat.

## Proof and gates
- Real free reads of at least one Alliance project (e.g. alliance-highline)
  and OKTO project 17: counts per status and a few rows checked by eye
  against the public page.
- Unit tests with recorded fixtures (no network in `npm test`).
- Browser QA with mocked identity/model for one pasted link of each.
- Free tool-schema check if the prompt changes. No paid model call and no
  live data write without the user's explicit yes.
- build, lint, test; commit; push; verify Vercel Ready and the panel; report
  in `docs/handoff/codex-alliance-and-okto-catalogues-report.md`.
