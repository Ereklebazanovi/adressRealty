# Per-project price visibility (2026-10-13)

## Implemented

`ProjectDoc.pricesHidden` is a defensively parsed boolean, defaulting to false.
The Georgian project editor has a plainly labelled switch and explains that
figures remain saved. A persistent notice above the editor's sections makes
the policy visible beside its independent apartment board. The assistant
preview also states the policy while retaining the real figures.

`lib/project-prices.ts` supplies immutable visitor projections. The public
portfolio reader strips project, plan and parking prices before returning
data. Public and authorized VIP detail routes also strip apartment-board
prices before passing props across the client boundary. The office reader
and `toProject` deliberately keep the figures intact.

The audit covers home/catalogue cards and per-m² figures, every budget band,
detail headlines, floor plans, the contact bar, apartment detail and parking,
the social links hub, personal selection summaries and cards, VIP member
cards/detail and public teaser bands, offer emails and WhatsApp offers,
enquiry/lead context, share images and metadata. No project-price structured
data writer exists. Unknown and hidden prices match every budget while
retaining curated order. They are never treated as the cheapest homes.

Selection snapshots are stripped of their office-only historic prices before
serialization, including gone items. Explicit currency quotes in hidden
project copy and broker notes use the existing five-language on-request text.
Email/WhatsApp composers enforce policy even when handed an independently
selected plan with a real price. Zero-price paths no longer print `$0` in
selections or offers. VIP teasers use a null band and on-request copy.

Assistant tools cannot set the switch. Edit confirmation refuses a changed
flag, and old private proposals missing it normalize to false without
accepting malformed values. No assistant prompt or input tool schema changed;
the free live schema check was therefore not required. No model API was called.

## Rules and project instructions

The brief refers to a project-field allowlist, but the actual projects rule
uses `hasAll` and has no `hasOnly` list. Following the code, the rule now
validates the optional `pricesHidden` field as a boolean. Old documents and
old callers can still omit it. No unrelated field or access rule was changed.
`AGENTS.md` now records the office-switch decision. No locked rule was broken.

This is a site display policy. Existing anonymous Firestore reads of public
project documents and boards remain unchanged; it does not make their stored
figures confidential. Ordinary non-price numbers in prose are preserved.

## Verification

- `npm test`: 511 passed, zero failed. Added flag parsing/conversion, immutable
  nested redaction, five-language offers/quotes, snapshots, budgets, VIP bands,
  public-reader enforcement, old-proposal compatibility and assistant
  preservation/refusal checks.
- `npm run lint`: passed.
- Local production fixture build: passed; post-build static-project scan passed.
- Final `npm run build` without fixture sources: passed (102 routes; 127 static
  assets checked). The real three-project portfolio was read successfully.
- Real Rules API `:test`: compile plus 24 synthetic create/update cases passed,
  including both switch values, omission, malformed values and non-office denial.
- Production-mode browser QA: 60 rendered pages across all five locales, then
  hydrated views at 390 and 1440 px. Tested actual public routes plus temporary
  protected-surface fixtures using the same production components and helpers.
  Tested opening an apartment and its WhatsApp links, the high-budget catalogue,
  the office preview and the real switch component. No browser errors or
  horizontal overflow. Switching off retained the entered price.
- Rendered markup and RSC price fields were audited separately. Fixed budget
  choice labels and React's `$1`-style references were excluded from monetary
  grep results; no project amount, conversion or quoted sentinel remained.
- English/Georgian project OG PNGs rendered successfully and were inspected:
  existing on-request copy, no numeric price.

Receipts and screenshots are local and gitignored:
`artifacts/qa/price-visibility-browser/`, `price-tests.txt`, `price-lint.txt`,
`price-build-final.txt` and `price-visibility-rules.json`. Temporary QA routes
were removed and fixture caches cleared before the final ordinary build.
The small WhatsApp `<pre>` fixture needed word wrapping; the production email
layout itself did not overflow.

## Deployment

Rules were published with `--account ebazanovi@gmail.com` after the gates.
The live ruleset exactly equals the file:
`a880cbc1-dfe3-4101-b298-7bfa5f38b45c`, SHA-256
`5d1a726097cc56bd0c8fb6c8406cce12a1caa01ac5394f73e34db33e34c13d96`.
Receipt: `artifacts/qa/price-live-rules-equals-file.json`.
Application commit `ed1d988` was pushed to main. Vercel deployment
`dpl_FdibJWofLwbhYLPBT5wMBQXFRC6B` is Ready and owns `adressrealty.com`:
https://adressrealty-4wa7rv2lb-erekle-bazanovis-projects.vercel.app

Production smoke: 23 pages returned 200 (catalogue, Boulevard detail, links and
VIP in all five languages, plus the three unauthenticated office shells).
Boulevard HTML and serialized price fields contain no numeric amount. The
Georgian detail/apartment and catalogue passed real Chrome checks at 390 and
1440 px without errors or overflow. The live English OG image returns 200 and
says Price on request. Temporary fixture and synthetic selection/VIP URLs all
return 404. No live editor save or personal-link visit was needed.

Build logs passed TypeScript and the 127-asset static-project scan. The runtime
log stream was read during smoke: no application entries or errors appeared in
that window. Receipts: `artifacts/qa/price-vercel-ready.txt`,
`price-vercel-build.txt`, `price-production-runtime.txt` and
`price-visibility-production/smoke.json` with HTML/PNG captures beside it.
No live project or board has been written.

## Boulevard restoration awaiting explicit approval

Read-only preparation verified the original backup contains 317 exact apartment
prices, a $1,528/m² project rate and $22,000 parking. A fresh read-only backup
and a proposed atomic two-document commit are in
`artifacts/qa/price-restore/`. It restores price fields and sets
`pricesHidden: true` together, with both current `updateTime` preconditions.
Apartment identities, floor/area/layout are checked against the original;
current statuses and other project content are retained. The proposal passed
the site's project/board parsers and visitor projections.

Do not submit it without Erekle's explicit yes. Prepare another fresh backup
immediately before writing. A changed version or apartment shape must stop the
operation without retries. After approval, verify exact prices through the
parser, refresh the site and audit live HTML again. Until then, Boulevard keeps
the earlier cleared live figures. Paid model calls: zero. Live data writes: zero.
