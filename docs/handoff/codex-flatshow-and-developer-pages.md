# Codex brief: the assistant reads NEXT's flatshow and developer pages (2026-10-15)

Read `AGENTS.md` in full first. Reply to the user (Erekle) only in Georgian,
short, one step at a time. Code, commits and this folder stay English.

## Why (Emin, 2026-10-15, conversation a520ff9d "NEXT Oriental")

Emin asked for a new project with plain instructions: apartments from
`https://flatshow.property/Tbilisi_Oriental#/`, description from
`https://next-property.com/next-oriental`, finance from an Excel he attached,
renders attached. The assistant cannot open web pages, so it added **zero
apartments** and replied with seven questions. NEXT (the agency's main
developer) publishes every project's apartments only on flatshow; there is
no file to give. Read his conversation in `assistantConversations` first.

Claude proved the data is reachable: flatshow's own page loads JSON from
`dev1.flat.show/client/module/get-filter-data?id=<complex uid>&view=module&lang=en`
(complex uid from `pro-api.flat.show/api/complexes?complexShortName=<Name>`,
e.g. `Tbilisi_Oriental`, `Cinema City` on next-property.com embeds). Each
placement has `placement.numeration`, `placement.floor[0]`,
`placement.total_area`, `living_area`, `balcony_area`, `total_price`,
`price_per_sq_m`, `planning_type`, `row2` (view), `placement.status` and
`placement_status.module_name` (AVAILABLE / RESERVED / NOT AVAILABLE) and
`main_filter_img` (a showfiles.net drawing). Oriental: 252 placements, 60 of
them parking spaces (P-numbers, "Parking space", 13.75 m2, $20,000).
Throwaway scripts: `artifacts/downtown/flatshow.mjs`,
`artifacts/downtown/oriental-excel.mjs`.

## The work, in order

### 1. flatshow links become an apartment table attachment
- Recognise `flatshow.property/<Name>` and NEXT project pages that embed it
  (next-property.com/*/apartments). Server-side, resolve the complex and
  fetch its placement JSON with the same protections as the link adapter
  (fixed hosts allowlist, HTTPS, manual redirects re-checked, size and time
  caps, signed owner tickets). No headless browser on Vercel.
- Turn it into an ordinary prepared table source (CSV/text part) that the
  existing reader and tools already understand: number, floor, total area,
  living area, balcony, USD price, layout name, view, and the status mapped
  AVAILABLE -> available, RESERVED -> reserved, NOT AVAILABLE -> unavailable
  (never sold; AGENTS.md four statuses).
- Parking placements are not apartments: summarise them into the project's
  parking figures (total spaces of all statuses, area, price) per AGENTS.md.
- Include every placement with its status; the office's words decide what to
  publish ("only green" means available only). Keep each drawing URL as an
  attachable showfiles.net file the office can confirm, never as a numbered
  drawing without the existing confirmation rules.
- Status refresh for an existing project must work by pasting the same link.

### 2. Developer pages become text attachments
- An allowlisted developer site (start with `next-property.com`) page link
  becomes a text attachment of its visible content (server fetch, strip
  scripts/styles/nav, cap length). No arbitrary hosts.

### 3. Fewer questions
- Prompt and tool guidance: ask at most three questions per reply, only the
  ones that block publication; when figures in a source disagree and are not
  required (e.g. instalment arithmetic), write the terms in general prose and
  say so in one line instead of asking. Keep "never invent" intact.
- Run the free tool-schema check after the prompt change.

## Proof before reporting
- Real, free reads of `flatshow.property/Tbilisi_Oriental` and
  `next-property.com/next-oriental` through the adapter, numbers checked
  against the scripts above (35 available apartments excluding parking; 60
  parking spaces, 13.75 m2, $20,000).
- Browser QA of Emin's exact message with mocked identity and model (see
  `artifacts/qa/emin-oriental-flow.mjs` for the harness pattern).
- No paid model call without the user's explicit yes; when he agrees, one
  real turn of Emin's message in a test conversation, not Emin's own.
- Gates: build, lint, test; deploy after gates (Claude may be unavailable);
  verify Vercel Ready and the panel. Report in
  `docs/handoff/codex-flatshow-and-developer-pages-report.md`.
