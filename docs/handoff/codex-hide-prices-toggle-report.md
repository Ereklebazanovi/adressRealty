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
`dpl_FdibJWofLwbhYLPBT5wMBQXFRC6B` reached Ready and served `adressrealty.com`
during the initial verification:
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
No live project or board was written before Erekle approved restoration.

## Approved Boulevard restoration completed

Erekle explicitly approved restoration in the follow-up conversation. One
atomic commit restored all 317 apartment prices, the $1,528/m² project rate
and $22,000 parking, and set `pricesHidden: true` together. Both current
`updateTime` preconditions were checked immediately before the commit. The
owner Firebase CLI OAuth login was used; the read-only service account and
its permissions were untouched. No write was retried.

Commit time: 2026-10-13 21:41:01 Tbilisi (17:41:01 UTC). Immediate fresh backup:
`artifacts/qa/price-restore/immediate-before-approved-restore-2026-10-13T17-41-00-952Z.json`.
Original backup SHA-256:
`8e98b81cdb256b2620d86b1ec9c2be2dabfb5caea8bfc2821dfaef56bce67751`.

Post-commit reads matched all 317 exact prices by block and apartment number
through the site's parsers. Every other project/board field was compared with
the proposed snapshot (apart from the deliberate server `updatedAt` stamps).
Apartment identities, floor/area/layout, statuses and other content were
preserved. The visitor projection has zero project/plan/parking prices and
null prices for every apartment; the office data retains the real figures.

Vercel's CDN and Data caches were purged with `vercel cache purge --yes`.
The first ISR response briefly retained the earlier cleared-price page;
safe GET polling verified regeneration before accepting any page as fresh.
All checked project copies then carried `pricesHidden: true`.

Production verification after restoration:

- 20 home/catalogue/detail/links pages across all five languages returned 200.
  Boulevard's RSC project/plan/parking figures were zero. Detail markup and
  apartment-board data contained no numeric project amount or conversion.
- High-budget catalogue requests retained Boulevard in every language.
- Real Chrome at 390 and 1440 px passed hydrated detail, apartment popup,
  catalogue-card and WhatsApp enquiry checks, with no browser errors/overflow.
- All five live project OG PNGs returned 200; inspected images say the existing
  on-request wording and contain no numeric price.
- No existing non-revoked Boulevard selection was found in the office list,
  so no personal link or test selection was created. Shared selection helpers,
  email/WhatsApp composers and VIP bands were additionally checked offline in
  all five languages against the actual restored snapshot: no price, no send.
- Production deployment `dpl_GV4Evqe4aMxeoozEuhHUhbCMzvuv` was Ready throughout
  the restoration check; application code did not change.

Receipts: `artifacts/qa/price-restore/approved-restoration-receipt.json`,
`approved-commit-result.json`, `after-approved-restore.json`,
`message-helper-verification.json`, `cache-purge.txt`, and
`production/verification.json` with HTML and screenshots beside it.
Paid model calls: zero. Authorized live writes: two documents in one atomic
commit. Additional live writes: zero. Messages sent: zero.
