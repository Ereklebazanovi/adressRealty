# Codex brief: a "hide prices" switch per project (2026-10-13)

Read `AGENTS.md` in full first. Reply to the user (Erekle) only in Georgian,
short, one step at a time. Code, commits and this folder stay English.

## Why

On 2026-10-13 the developer of Tbilisi Boulevard asked the agency to show no
prices until the end of the year. There is no switch for that, so Claude
cleared the prices in the live data by script (317 apartment prices, the
per-m2 rate and the parking price), after a full backup:
`artifacts/downtown/blvd-prices-backup-2026-10-13.json` (local, gitignored;
a copy is on the user's Desktop). Developers will ask this again. The office
must be able to hide and show a project's prices themselves, instantly, free,
without AI and without losing the figures.

## The feature

- `ProjectDoc.pricesHidden: boolean`, default false. `parseProjectDoc`
  reads it defensively (absent or malformed is false). Add the key to the
  `projects` rule's field list in `firestore.rules`, run the rules `:test`,
  publish with `--account ebazanovi@gmail.com`, confirm live equals file.
- Project editor (panel): one plainly labelled switch, e.g. "ფასების დამალვა
  საიტზე", with one line saying the figures stay saved and come back when
  switched off. Saving refreshes the site as every save does.
- Public site: when on, **every** price of that project reads as "price on
  request" in all five languages, and no figure leaks anywhere. Grep for every
  place a project or apartment price reaches a visitor, at least: project
  card and catalogue, budget filter/search (an on-request project must not
  vanish from results or sort as $0), project page headline and per-m2,
  floor-plan cards, availability board and apartment detail, parking,
  personal selections `/s/[id]`, VIP member pages and the `/vip` teaser price
  band, offer emails (`lib/offer-email.ts`), share/OG images
  (`components/og/`), structured data or metadata, WhatsApp enquiry texts.
  Reuse the existing "price on request" path wherever possible rather than a
  second wording.
- The panel keeps showing the real figures to the office (board editor,
  assistant preview), with a visible note that the site hides them.
- The assistant: edits must preserve `pricesHidden` unchanged (like motion),
  and its preview should say prices are hidden on the site. No new tool.
- Tests: a parse test for the flag, and a test that a hidden-price project
  renders no price through the shared helpers you use. Then a local
  production build and a browser check of Boulevard-shaped data at 390 and
  1440 px: grep the rendered HTML of each affected page for any `$` amount.

## After it is live (needs the user's explicit yes, it is a live write)
Restore Boulevard's exact prices from the backup and set `pricesHidden: true`
in the same step, with `updateTime` preconditions and a fresh backup first.
Then the figures are back in the data and still invisible on the site, and
the office can switch them on at year-end. Verify through the site's parser
and the live HTML after a refresh.

## Gates and deploy
`npm run build`, `npm run lint`, `npm test`, rules `:test` and live-equals-
file check, the free tool-schema check if the assistant prompt or tools
change. You may push and deploy after the gates (Claude is unavailable);
verify Vercel Ready, smoke the touched pages and read production logs. No
paid model calls. Commit separately; record what you did in
`docs/handoff/codex-hide-prices-toggle-report.md`.
