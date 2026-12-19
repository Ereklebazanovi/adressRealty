<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Adress Realty

Five-language showcase and lead-generation site for a premium real estate
agency working across Georgia. Next.js 16 (App Router, Turbopack), React 19,
Tailwind v4, Firebase (Firestore + Auth), Cloudinary, Resend.

Public site: `app/[locale]/`. Broker panel: `app/admin/`, Georgian only, and
deliberately outside the locale tree.

Files in this repo carry their reasoning in header comments. Read the header
of a file before changing it - it usually names the alternative that was tried
and rejected.

## How to use this file

Read it in full before your first edit in a session. It is short on purpose;
it will stay short.

Everything below is a **decision that has already been made**, written down so
it is not re-litigated every session. It is not a set of laws that outranks
the task in front of you.

- If a rule here is wrong for what the user actually asked for, follow the
  user and **say in your summary which rule you broke and why**. Never
  silently work around one, and never refuse or shrink a task because of a
  line in this file.
- If a rule here contradicts the code, **the code wins**. Say so, and propose
  the correction to this file.
- If the user corrects you on something that will still be true next week,
  propose the line for this file before you move on. A rule the user has had
  to say twice belongs here.

Rules here describe this project. They are not a substitute for reading the
file you are about to change.

### Locked versus current

Two different kinds of line live below, and confusing them is the main way
a file like this goes wrong.

**Locked** is a decision somebody made, and it says who and why: a client
call, a contract, an accessibility floor, a security property. Going against
one needs the user's word, and a note in your summary.

**Current** is simply how the project is today. It is written down so a new
file matches the ones around it, not to freeze anything. Change it whenever
the task is better for it - then update the line here, or say it should be
updated.

If a line does not name a reason, it is current, not locked. Do not read the
imperative mood as a prohibition: "cards are a three-column grid" is a
description, and nothing here forbids a better layout.

### Creative latitude

When the user asks for design, ideas, alternatives, a rethink, or just
something that looks better, **this file is the starting point and not the
ceiling.**

- Propose what is actually better, including when it contradicts a current
  line. Show options rather than one safe answer.
- A locked rule constrains a *proposal* only as far as its stated reason
  reaches. The palette is locked; the layout it is used in is not.
- Where a good idea does hit a locked rule, put the idea forward anyway,
  name the conflict, and let the user decide. That is their call, not this
  file's.
- Never answer a creative request with a convention. "The conventions say
  no" is not an answer, and a smaller answer than the user asked for is a
  failure of this file, not a success.

## Copy rules

These are client decisions, not style preferences. They are the mistakes that
get made most often.

1. **No em dashes in visible copy.** Use a plain hyphen, or parentheses or a
   colon where the sentence wants them. Code comments and numeric en dashes
   (`1290-2350`) keep theirs; this rule is about text a visitor reads.
2. **Apartment, never lot.** `ლოტი` and `лот` are auction words. Write `ბინა`
   and `квартира`, and "apartment" in the Latin-script languages.
3. **Premium, never boutique.** The client struck the word. It must not come
   back in any of the five languages.
4. **The agency covers the whole country.** Not just Tbilisi and Batumi.
   Visitor-facing copy says Georgia; the filter is labelled Location, not City.
5. **Payment terms are prose.** Installments are written by the broker into
   `highlight`. There is no structured payment-terms field and one must not be
   added. They are optional (the user, 2026-10-16): without them the card
   simply has no terms line.
6. **The brand is Adress Realty, with one d** (the owner's confirmation,
   2026-09-28). "Address Realty" was a mistake. The ordinary English noun
   "address" is unaffected, and so are internal identifiers (the repo, the
   Cloudinary folder, the Firebase project id).

## Content model

- **Project motion is public only.** `ProjectDoc.motion` holds an optional
  muted loop and named films in five languages. Versioned MP4/JPEG files live
  under `public/projects/<slug>/` with immutable caching: the existing Vercel
  hosting avoids another storage service and keeps repeat traffic small.
  Every file stays under 45 MB. Developers prepare the renditions; the panel
  previews, edits film names and removes them.
  Chat draft tools do not set motion: it remains a developer step requiring
  a deploy. Edit drafts preserve existing motion unchanged; new-project
  reconstruction tests exclude motion (the user's decision, 2026-10-06).
  Loops load on hover or in view, films only on tap. Reduced motion and
  Save-Data leave the photo standing.
  VIP projects have no motion because static paths are public. YouTube's
  project `videoId` field is retired and ignored when old documents are read.
  The social `youtubeUrl` is also ignored; its legacy settings-rule allowance
  remains so merging an old settings document still works.
- Every translatable value is `Localized<T>` - all five locales - resolved
  through `pick()` in `lib/i18n.ts`. Never read a locale key directly.
- `sourceLocale` is `ka` (what the broker writes and what closes every
  fallback chain). `defaultLocale` is `en` (where a visitor with no locale in
  the URL lands; the client's call of 2026-09-26, it was `az` before). They
  answer different questions and are different on purpose.
- **Locations are an open set.** A location is a five-language name a broker
  types into `ProjectDoc.location`. There is no `City` union and there must
  never be one again; the filter is derived from the published portfolio by
  `locationOptionsOf`. `locationKey` gives it a stable `?location=` identity.
- **A map pin needs the building's location** (the user, 2026-10-19, after
  NEXT Oriental showed only Ortachala). The assistant uses a source-backed
  street address, coordinates or Plus Code, never a district-only query or
  the developer's sales office. Missing exact location stays optional and
  visibly approximate in the preview and public map. Public page attachments
  retain inert structured place/map-query evidence without fetching maps.
- **Floor plans carry names**, not a five-member typology. `LegacyUnitType`
  survives only so documents and leads written before the change still read.
- **A board owns the plan figures.** With an availability board, plan groups
  and their minimum price/area are derived on read from `available` apartments
  only. Reserved and sold apartments do not set advertised minima. Stored
  `boardPlan` retains the source layout when the broker edits its display name;
  plan ids, pictures and translations survive. No available price means price
  on request, never a fallback to a sold price. Without a board the manual
  plans work as before. See `lib/project-board.ts`.
- **Price visibility is an office switch** (the user, 2026-10-13).
  `ProjectDoc.pricesHidden` defaults to false and never clears stored figures.
  Public readers remove project, plan, apartment and parking prices before
  client serialization; unknown prices remain in every budget filter.
  The panel retains the figures with a visible note, and assistant edits
  preserve the switch unchanged. See `lib/project-prices.ts`.
- **An apartment shows its own drawing when there is one** (the founders,
  2026-09-30: one 52 m² render for every one-bedroom from 41 to 84 m² was
  wrong). `ProjectDoc.layoutImages` holds drawings tied to an area, a block
  and/or apartment numbers; the board picks number first, then the closest
  area within 1 m², a block's own drawing before a general render
  (`lib/layout-images.ts`). No fit shows the type's picture captioned as an
  example. A picture counts as the apartment's own plan only when it names
  the apartment's number (`layoutMatchFor`), or when a developer catalogue
  assigns it to that apartment (2026-10-16, below); a match by area, even an
  exact one, is captioned as a similar-sized example. The check of every
  Tbilisi Boulevard drawing (2026-10-01) is why: the general "46 m²" render
  is labelled B109 inside and was showing on C-A A412, and the D-A drawings
  print apartment numbers the price list does not share (drawing 210 and the
  list's 212 are both 40.9 m², different positions). Read the label on a
  drawing before writing numbers into it. The editor reads the area from
  the file name ("42 კვ.მ.png").
  Transparent PNG renders must be flattened on white: converting one to JPEG
  without it gave the live site black plans.
- **Parking is three figures, not a board** (2026-10-01: Tbilisi Boulevard
  prices every space at $22,000). `ProjectDoc.parking` holds spaces in the
  project, area per space and price per space; the page shows them with a
  WhatsApp button, and which spaces are free is the broker's answer. The
  count is the project's total, never "left": nobody reports parking sales
  to the office. Add numbered spaces only when a developer prices them
  differently.
- **An apartment has a stable `id`.** Anything that points at one beyond a
  single request - a selection link, anything stored - uses `UnitPlan.id`,
  never the array index: a reorder or a deleted row repoints an index at a
  different apartment, silently. A sold apartment is marked `soldOut`, not
  deleted, and drops out of the "from" figures through `headlineOf`.
- **A project is `public` or `vip`.** VIP is the client's closed tier
  (2026-09-24), and since 2026-09-29 it is closed in fact, not only unlisted:
  - The rules refuse a VIP project, and its availability board, to anyone
    but a broker. The site's anonymous read is a query for
    `visibility == "public"` - a rule is not a filter - so **every project
    document must carry `visibility`**; one without it is invisible.
  - The server reads VIP through a read-only service account
    (`FIREBASE_SERVICE_ACCOUNT_JSON`, `roles/datastore.viewer`, a Vercel
    Sensitive variable; `lib/firebase/admin.ts`). Never in a client module,
    never logged, never in the repo. Without it VIP is unreachable and the
    public portfolio is served as usual; never the demo data.
  - A VIP project opens only inside a personal link:
    `/[locale]/s/[id]/projects/[slug]` and
    `/[locale]/vip/[token]/projects/[slug]`, each re-checked per request.
    `/[locale]/projects/[slug]` 404s for it.
  - Its photographs are Cloudinary `authenticated` uploads. The browser
    only sees `/api/vip-media/...`, which re-checks the link, signs the
    source on the server and sends a resized copy (`lib/vip-media.ts`). A
    VIP project never saves with an open photo, nor a public one with a
    closed photo. Switching visibility copies every picture into the access
    it needs (the user, 2026-10-19: the editor used to ask for every photo,
    drawing and plan picture to be uploaded again). The copy keeps the
    public id under the other Cloudinary type, so a repeat or a switch back
    reuses it; originals are kept, by the user's choice, and nothing on the
    site links them after the switch (`lib/photo-access.ts`). The project
    editor and the assistant preview's VIP switch both use it.
  - The panel reads the portfolio with the broker's own session, after the
    auth gate (`components/admin/admin-portfolio.tsx`); an admin page must
    not read projects while it renders on the server, because its HTML is a
    public shell.

  - A member's link may name a personal manager (`vipAccess.managerId`, a
    broker id; the user, 2026-10-19). The member's page shows the manager's
    card, and its WhatsApp button still writes to the office's number,
    naming the manager: brokers carry no phone, so the office sees every
    enquiry (`lib/brokers.ts`). A broker can set, change or clear it on a
    live link only. The VIP links tab also offers, per project, one ready
    WhatsApp/email message per active member, in the member's language with
    their personal link to that project; the office presses send, and
    nothing about the sending is stored.

  `readProjects()` leaves VIP out unless a caller passes `includeVip`, so a
  new public page is safe by default. There are no client accounts: the link
  is the key. What is still public: a selection's snapshot (project and plan
  names, by the link's id) and a broker's list of project slugs.
- **The portfolio is real** since 2026-09-29 (Tbilisi Boulevard; the six demo
  projects were deleted from Firestore). `lib/demo-projects.ts` survives only
  for a deployment with no Firebase configured; a *failed* read shows an empty
  showcase, never the demo buildings, and there is no import button any more.
  The file stays server-only, and a build-time scan checks that no repo
  project name or slug lands in `.next/static`.
- **The panel is for the office, not for developers** (the user, 2026-09-29):
  no "repo", "cache", "Firestore" or deploy commands in its words, no import,
  cache or reset screens. Every save refreshes the site itself.
- **The public `/vip` page shows VIP projects only as `VipTeaser`s**
  (client decision, 2026-09-27): location, district, status, handover and a
  price band - never the name, developer, slug, exact price or photo URL. The
  photo is reduced to 48x36 pixels on the server (`/api/vip-cover/[key]`,
  keyed by an HMAC, not the slug); CSS blur alone does not count.
  `UNSUBSCRIBE_SECRET` also protects these VIP photo keys. In production it
  must be at least 16 characters; if missing or short, the cards show a
  neutral background and log the configuration error, never a guessable hash.
  `vipTeasersOf` in `lib/vip.ts` is the only way VIP data reaches that page,
  and `tests/vip.test.ts` pins its fields. VIP has no public price: terms are
  agreed on the phone.
- **A client has one page** (`/admin/contacts/[id]`, the user, 2026-10-19:
  offers, selections and VIP links each had a screen and knew nothing of each
  other). It shows the person, three actions (send a project, choose
  apartments, VIP access with its manager) and a history of VIP links,
  selections, the site request and sent emails. Sending works for any
  project: a VIP project goes as the member's personal link to it, and
  without VIP access the page says so. WhatsApp sends are not recorded,
  since the office presses send inside WhatsApp. Kept small on purpose; the
  menu screens remain lists and group sends.
- **A selection's notes are one language, not `Localized`.** `intro` and each
  item's `note` are one message to one person, in the language they were
  written to. A price quoted for one specific unit goes in the note; there is
  no field for it.
- **An apartment has four statuses** (the founders, 2026-10-08): `available`,
  `reserved`, `sold`, and `unavailable` (მიუწვდომელი). The last means the
  developer has not released it for sale, never that it sold. Explicit
  "not available" developer labels map to it without asking; colour alone
  proves no status. Only available apartments set advertised price/area.
  Old statuses are preserved; the office corrects historical sales itself.
- **Availability has two office paths.** A broker changes one apartment
  directly on the project editor's board; Excel is for the first upload or
  bulk changes, so founders do not need to download a workbook for a sale.
  `availability/{slug}` holds the board. A direct edit checks the latest row
  before writing; an .xlsx upload replaces the board only after every row
  validates and omitted apartments are acknowledged. The number, layout and
  block columns of the template are Text, because Excel turns "7-02" into a
  date; the reader reports a date where a name belongs. With no board, the
  project page is as it was.
- **Developer workbooks are proposals, never automatic writes.** All sheets
  can be selected; hidden sheets and our template's examples start excluded.
  Blank status starts as available (developers delete sold units), stated on
  screen and changeable. What the reader cannot decide is asked as a short
  list of questions above everything else (which of two prices, which column
  is bedrooms - offered by its values), each asked once across sheets; row
  errors are grouped by message, never listed hundreds deep (2026-09-29, the
  first real workbook showed 223 errors that were three questions). Colours
  only produce review warnings.
  Missing apartments are kept or marked sold, never silently deleted. The
  review lists source rows, changes and errors; a transaction compares the
  board captured on upload. `lib/availability-import.ts` is the reader/review
  boundary for future inputs.
- **Developer packages can be read with AI** (2026-10-04). The office's
  new-project guide and existing-project board use Excel/CSV only, through
  the free reader and review (the founders, 2026-10-05). AI package import
  lives at the unlinked `/admin/ai-import`, for an existing project chosen
  there, until a chat-based design replaces it. That page accepts Excel/CSV,
  PDFs and images together.
  The browser prepares tables, PDF pages and white-ground images. Originals
  and paid receipts stay in the broker's IndexedDB on this device, never on
  our server; reloads restore them without automatically resuming paid reads.
  Starting another package archives the earlier paid work so it can be reopened.
  A workbook the existing reader understands
  without questions takes the free path. Otherwise the server-only official
  Anthropic SDK uses `claude-opus-5-5`; `ANTHROPIC_API_KEY` is Sensitive in
  Vercel Production/Preview, never public, printed, logged or committed.
  Records and approvals are sealed with `ASSISTANT_SIGNING_SECRET`, else
  that key (`lib/signing-key.ts`): copy the key's value into it before
  replacing the key, or every earlier conversation drops out of the lists.
  Adding files appends by name, size and modification time; individual files
  can be removed without losing the rest. Free counting precedes one broker
  approval for the entire package. Consecutive extraction steps and one final
  comparison of every step each have a hard $3 maximum, including output;
  the whole package is capped at $10. Over-cap packages ask the office to
  deselect pages. The guided draft merges by block and apartment number;
  blocks absent from a later package keep their earlier apartments by default.
  Reported cost comes from usage, including cache writes and reads. A small
  structured record envelope avoids the API's grammar-size limit. Apartment
  tables use one source per page and short row arrays; extraction uses low
  effort, with 32,768 total output tokens for tables and 8,000 for drawings.
  Architectural dimension labels alone do not classify a drawing as a table.
  Numbered table text is counted locally when possible, so a model count typo
  does not throw away a complete table. Ordinary
  apartment, project and drawing parsers validate every record on the server.
  Signed one-use approvals and `aiImportUsage/{uid}` counters/claim hashes use
  the broker's credentials and enforce 30 paid requests per hour across
  instances. No developer content is in those spending records. Their rules
  must be published before paid reads work. A proposal never writes a project
  or board: apartments use the existing acknowledged review and conflict-
  checked transaction, facts edit the form only after explicit selection,
  and chosen drawings use the existing uploader. Numbers require a visible
  printed label and a broker's confirmation; area-only matches stay examples.
  Each paid part is saved before the next call. A named failed file/page never
  discards successful parts; its separate retry is newly quoted and approved.
  Partial review keeps missing existing apartments; unread pages prove no sale.
  Georgian status, step/file/page, elapsed time, per-file checklist and actual
  spending against the approved maximum stay visible, with dollar cents.
  Reading disables guide navigation and warns before leaving the page.
  Interrupted reads are never automatically retried; unknown usage is shown
  as a reserved upper bound instead of claiming a zero-dollar cost.
- **The panel assistant proposes, the office confirms** (the user, 2026-10-06).
  `/admin/assistant` uses the stage 1 owner-scoped `projectDrafts`, its 12
  proposal tools and the approved `cut_page_picture` tool (stage 2d Part B,
  2026-10-07). New projects call `publishProject`; edits call `applyEdit` only
  from the broker's confirm button. The guide, board editor and old AI import
  remain independent. New conversations mirror office-visible text and filenames to bounded
  `assistantConversations` message chunks (the user, 2026-10-08). Every office
  account can read them, their starter and spending; only the owner continues.
  Old conversations remain owner-only. IndexedDB keeps the owner's history
  and originals; prepared evidence paths also remain owner-only. Expired
  reading copies become history notes after 24 hours, so an explicit next
  message can continue without uploading or reading an old file again.
  A free preflight keeps matching history/cache, or reconstructs missing/stale
  owner history from the office-visible words and current proposal. It runs
  before sharing the new message; revision checks refuse an older device's
  attempt to overwrite newer words. Spending/calls/reservations never reset.
  Published chats accept a new message by opening a fresh edit conversation;
  their published proposal and closed spending ledger remain intact. The
  25-call conversation cap remains, with a plain next step rather than a
  silent stop. No interrupted paid call resumes automatically.
  The chat is
  the one place to answer (the user, 2026-10-16, replacing the free preview
  answers of 2026-10-08: Emin answered NEXT Oriental's three questions in
  preview boxes that recorded words without changing facts, and publication
  stayed blocked). The preview lists open questions read-only; a chat answer
  is recorded by exact excerpt and applied to the facts in the same turn. An
  open question does not block confirmation; a missing required fact does.
  Unanswered picture choices preserve existing media while factual edits are
  confirmed.
  Prepared reading-service files are deleted on publish/apply/delete, and the
  broker's own files older than 24 hours are cleaned up on the next visit.
  Owner manifests live in `assistantFiles/{uid}/parts/{partId}`, separate from
  content-free spending in `assistantUsage/{uid}/conversations/{id}` and its
  one-use `claims`. Spending shares the old reader's 30 calls/hour counter.
  The configurable default ceiling is $4 per conversation. A prefix reported
  cached by the previous call less than 55 minutes ago reserves at cache-read
  price; otherwise the 1-hour cache-write price. Output allowance is 16,000 tokens,
  32,768 only when the turn carries a table above 150 rows. Price 1-hour cache
  writes separately at $8/M. Never retry/resume a paid call automatically.
  The conversation screen has no setup form or close action (the user's
  stage 2c decision, 2026-10-06). Its first message creates a private provisional
  link; tools can propose a real new-project slug or open an existing edit.
  Only new proposals can change their slug/access; edits keep both. The office
  can adjust the link and VIP access in the preview, with photo access checked.
  Preview details stay folded and missing publication facts appear on demand.
  Conversation deletion asks once, removes the proposal/files/local history
  and preserves the spending ledger. The ceiling has no input on this screen:
  a ceiling refusal offers a confirmed $2 increase, never an automatic retry.
  Links become ordinary browser attachments through the stage 2b Google adapter;
  videos receive one plain line: Erekle adds them; send him the link, without
  follow-up questions. GOOGLE_DRIVE_API_KEY is server-only,
  restricted to Drive; without it the office sees a plain not-set-up line, with no
  keyless fallback. Fixed Google HTTPS hosts, manual redirect/private-IP refusal
  and signed owner selections apply; DNS pinning is omitted (the user, 2026-10-08).
  Originals stay capped at 80 MiB, links at 160 MiB / 60 files.
  A Sheet refused specifically for Drive's export-size limit gets one free
  public docs.google.com XLSX export attempt. Only the generated
  doc-<shard>-<shard>-sheets.googleusercontent.com redirect hosts are added;
  every hop checks public DNS, sends no credentials/cookies/key, and retains
  the 8 MiB workbook cap and PK signature check. Other failures do not fall back.
  Flatshow project links and NEXT apartment embeds become ordinary apartment
  CSV and source/parking text attachments; NEXT description pages become inert
  text attachments (2026-10-15). Public developer HTML is now accepted from any
  HTTPS host (Erekle, 2026-10-15, widening the previous NEXT-only decision).
  Each redirect rechecks protocol, credentials, port and all resolved addresses;
  private/reserved addresses are refused. No cookies, credentials or scripts
  are used. Reads are capped at 4 MB/45 seconds, visible text at 180 KB, with
  owner-signed selection and regeneration hash checks. A JavaScript catalogue
  without apartment-like visible content asks plainly for a price file or a
  board screenshot with its colour legend. Structured publisher/API adapters
  retain their fixed hosts.
  Alliance and OKTO project/catalogue links also produce apartment CSV plus
  source text (Erekle, 2026-10-16), in isolated readers. Alliance's anonymous
  POST read APIs require no key/cookie; its price fields are already USD,
  despite the public GEL display. Keep discounts separate. Its `active`
  status means available; unknown/ambiguous labels refuse the whole read.
  Read all pages, preserve block/number identities and never infer a sale
  from an omitted apartment. OKTO's HTML catalogue spans A and B, but its card
  template can print A and project 17 for both. Match each card's stable
  apartment id to its floor polygon and the explicit block/floor links;
  preserve the displayed label as evidence. Polygon `data-status` defines
  0 available, 1 sold, 2 reserved, independently of colour/check icons.
  Reconcile available counts per block/floor across every page. Missing
  prices stay unknown. Both keep public-DNS/HTTPS/cap checks and the existing
  owner-signed, hash-checked attachment boundary; a changed/unreadable source
  asks for a price file or board screenshot with its colour legend.
  All explicit Flatshow module statuses survive; NOT AVAILABLE is unavailable
  even when the internal status says SOLD. Parking
  is excluded from apartment rows and counted across all statuses; its area
  preserves hundredths (Oriental: 13.75 m²). A catalogue's own
  apartment-to-drawing assignment counts as each apartment's plan (the user,
  2026-10-16, replacing printed label plus office confirmation for these):
  its showfiles drawings start chosen in a new project (4 MB each), upload
  without being shown to the model, and after a turn has proposed apartments
  the free `catalogue_drawings` action re-reads the catalogue on the server
  and links them by number, refusing a number shared across buildings
  without a matching block or an area off by over 1 m². A drawing already on
  an apartment is kept. PDF and area drawings keep the printed-label rule.
  A developer page also offers its own photos (share image, then gallery,
  menus and other projects left out), each checked by type and size
  (60 KB-15 MB) on any public HTTPS host; the first eight start chosen in a
  new project, so the main photo can be the developer's exterior.
  Generated text is capped at 180 KB and hash-checked again before attachment.
  The assistant finishes instead of asking (the user, 2026-10-16, after the
  founders called it a checkpoint): it follows a long office message as an
  instruction, uses every fact a source states (developer, handover, floors)
  without asking, leaves an optional fact out with one line, and writes all
  five languages of every text it writes (translating is not inventing).
  Required for publication: name, location, district, developer, handover
  or completed, floors, main photo, apartments (a market rate replaces them
  only when editing an existing project with no board), plan names, about
  and imageAlt. Payment terms and amenities are optional. It asks at
  most three questions per reply, only for a required fact found nowhere or
  a contradiction; inconsistent optional payment arithmetic becomes general
  prose plus one note. Replies are plain text; Markdown is stripped.
  PDF pictures are cut locally from the original in this browser. Drawings
  gain 4% of the page on every side, clamped to the page. Photo and plan-picture
  cuts use the model's box exactly (2026-10-07: padding pulled Cinema City's
  navy frame, neighbouring photos and partial type titles into the pictures).
  Only the chosen JPEG is uploaded. Cuts stop inference and complete through
  a free broker action,
  with 40 per office turn and 200 per conversation across continuations/reloads.
  Owner manifests at `assistantCuts/{uid}/conversations/{id}` track deterministic
  originals before upload, unused-asset deletion and published assets to keep.
  Numbered replacement drawings require a fresh office confirmation. Better
  cuts require another office message and tool call, except for the bounded
  stage 2e check (2026-10-07, standalone redesign 2026-10-08): once after an
  office turn's cuts, with only their deduplicated visual source page parts,
  metadata and registered server-fetched 768 px pictures. No conversation
  history is sent. A short check prompt uses review_picture_cuts only,
  adaptive thinking at low effort and 3,000 output tokens plus 200 per cut
  (maximum 10,000): thinking spends from the same allowance, and 1,024 for
  three cuts was cut off mid-verdict in the first paid smoke. Count first; reserve fresh input with the 15% buffer
  and the full output allowance, without cache-write directives or changing
  the chat's cache record. The $0.50 cap, conversation ceiling and call limits
  all apply. Over-cap checks are refused, without splitting or automatic
  retries. A failed check is never automatically retried; the office may try
  it once. Code may re-cut a checked picture once on the same
  page, with its purpose/target unchanged. Re-cuts are never re-checked.
  The thumbnail grid allows bulk number confirmation only for shown drawings
  that are checked or re-cut, excluding bad/doubtful/unchecked pictures, and
  retains a separate record per drawing. Removal is a free owner action.
- **New projects are reviewed before publication.** The six-step guide keeps
  one unfinished draft per broker in this browser's local storage. It does
  not create a public Firestore draft. The final action validates and creates
  the project and board in one broker-authenticated transaction, refusing an
  occupied project or board id. Drafts do not transfer between devices.
  Floor count and the market rate are editable initial suggestions from the
  uploaded board; handover and location require the office's input, amenities
  are optional (2026-10-16).
  Existing projects retain independent project and board saves.
- **A contact is an email address or a phone number, and either alone is
  enough.** WhatsApp is the agency's primary channel, so most of the people
  the office talks to have given a number and nothing else; a book that
  required an address did not produce addresses, it produced a book missing
  most of the pipeline. What is still refused is a contact with neither.
  `phone` is digits only, unlike `LeadInput.phone` which is stored as typed -
  this one builds a `wa.me` URL and cannot guess at a missing country code.
  Both identities are dedup keys. A missing identity may be filled in later;
  email stays immutable because an unsubscribe token signs the document id,
  while a broker may correct a mistyped phone after validation and duplicate
  checking. This preserves the contact while fixing its WhatsApp link.
- **A contact's language is optional and is never filled in silently.** A
  broker often has only an address; forcing a choice at contact-entry time is
  friction, and a silent default is worse - nobody would ever learn that six
  Turkish investors had been written to in English. The decision is deferred,
  not skipped: the send screen counts the contacts missing one and asks once,
  for the whole group, where the consequence is on screen.
- Closed sets that genuinely are hardcoded, because they are shared vocabulary
  a visitor scans for and must exist in five languages: `PlanBadge`,
  `Amenity`, `ProjectStatus`, `ImageKind`.

## Routing

- **Real routes per locale. Never `#hash` navigation.** The site carries paid
  advertising: a campaign cannot land on a fragment, a fragment is not
  indexable, and a visitor has no link to forward.
- A new public section needs four things, all of them:
  1. a route under `app/[locale]/`
  2. `generateMetadata` with a canonical and `hreflangAlternates`
  3. an entry in `app/sitemap.ts` (one `<url>` per language, each carrying the
     complete alternate set)
  4. a row in `nav` in `lib/site.ts`, if it belongs in the menu
- **Personal pages are the exception, deliberately.** `/[locale]/s/[id]` is a
  broker's selection for one client: `noindex`, no canonical, no hreflang, no
  sitemap entry, no nav row. It is also *not* disallowed in `robots.txt` - a
  crawler that may not fetch it never reads its `noindex`, and the WhatsApp
  preview has to reach it. The id is the only lock, so the document holds no
  phone or email; see `lib/selections.ts`.
  `/[locale]/vip/[token]`, a VIP member's link, follows the same terms. It
  opens the whole VIP collection as it is today, so nothing is resent when a
  project is marked VIP; see `lib/vip.ts`. The project pages under both
  (`.../projects/[slug]`) do too, and are rendered per request so a revoked
  link stops at once.
- **The social `/[locale]/links` hub is also an exception:** it is a direct
  destination from social profiles, not an organic search page. It has
  `noindex`, no canonical or hreflang, and no sitemap or main-nav entry. Its
  language switcher links directly to the five real routes.
- `proxy.ts` redirects locale-less paths to `/en`. Its matcher must keep
  excluding `api` and `admin` - without that every lead 404s.
- No layout under `app/[locale]/` may export `dynamicParams = false`: it
  governs every route below it, and with it every VIP project and every
  project published since the last deploy was a 404 (fixed 2026-09-27;
  `tests/routing.test.ts`). An unknown locale 404s through `notFound()`.

## Firestore

- **`firestore.rules` and `firestore.indexes.json` are copies. Neither is
  what evaluates.** Editing them changes nothing until they are deployed:

      firebase deploy --only firestore:rules,firestore:indexes

  `firebase.json` and `.firebaserc` are committed, so that command needs no
  flags - only `firebase login` once. By hand it is Firebase console ->
  Firestore -> Rules (or Indexes) -> paste -> Publish, twice.
- Consequence: a new lead placement, a new lead field, a new settings key or a
  new collection is **dead on arrival** - the write returns PERMISSION_DENIED,
  or for `offers` is silently not logged. If you add one, say so explicitly in
  your summary and tell the user it needs publishing. Do not assume it works.
- The same for a query: one with a `where` and an `orderBy` on different
  fields needs a composite index, and without it Firestore answers
  `failed-precondition` rather than returning fewer rows. `/admin` turns that
  answer into a button - Firestore's error carries a console link that creates
  exactly the missing index, and `use-leads.ts` puts it on screen instead of
  swallowing it. Declare the index in `firestore.indexes.json` as well, so it
  is reviewable and so a fresh environment does not have to hit the error
  first.
- Closed sets mirrored in two places that must always change together:
  `LEAD_CHANNELS`, `LEAD_PLACEMENTS`, `LEAD_STATUSES`,
  `LEAD_PREFERRED_CHANNELS`, `LEAD_PURPOSES`, `LEAD_BUDGETS` in `lib/leads.ts`
  and the same lists in `firestore.rules`; the settings keys in
  `lib/settings.ts` and the `hasOnly` list in the `settings/{settingId}` rule;
  `PAGE_IDS` (`lib/pages.ts`), `FILE_IDS` (`lib/files.ts`) and the id lists
  in the `pages` and `files` rules. `tests/leads.test.ts` reads `isValidLead`
  and fails when a lead list drifts; `tests/vip.test.ts` does the same for
  pages and files.
- Files visitors download (the bank-details PDF) live base64 in `files/{id}`,
  capped at 700 KB, and are served by `/api/files/[id]`: the project has no
  Storage bucket, and one now needs Firebase's paid plan.
- `leads` accepts an unauthenticated create, because the site writes them from
  a Route Handler with web credentials. The rules are the only gate on that.
  Do not loosen `isValidLead`. The one service account is read-only, for VIP
  (see the content model), and must stay read-only: writing through it would
  step around every rule in the file.
- Live settings come from `settings/site`, which exists. `DEFAULT_SETTINGS` is
  the fallback for an absent or malformed document, not what visitors see -
  changing a default does not change the live site. The panel does.

## Reading data defensively

Validation lives in the parse functions, not in the security rules:
`parseProjectDoc` in `lib/projects.ts`, `parseSettings` in `lib/settings.ts`.
They check field by field and drop what they cannot use, so a malformed
document renders incompletely instead of breaking the page. A new field on a
stored document gets the same treatment.

## Visual language

**Locked, and only this:** the palette and the typefaces. They are sampled
from the client's logo, the client signed them off, and `logo1.png`
dissolving into the page ground depends on them. If one looks wrong, report
it - do not quietly "improve" it.

**Not locked, and never has been:** layout, spacing, composition, hierarchy,
motion, and the design of anything new. Those are open, and a proposal that
makes the site better is wanted. The rules below are about *how* colour is
wired up, not about what may be designed.

- Tokens in `app/globals.css` are **roles, not literal colours**. `ivory` is
  always the page ground, `petrol` always the primary ink; the `.dark` block
  redefines what a role resolves to. Do not hardcode a hex in a component, and
  do not write a `dark:` variant for something that has a role token. The one
  place hex literals are correct is `components/og/` - Satori draws the share
  cards and cannot read CSS custom properties, so that file mirrors the tokens
  by hand and has to be updated alongside them.
- `--color-brand-500: #c15e36` is the exact mark colour, `--color-ivory:
  #f7f4ef` the cream disc, `--color-petrol: #0e3a3e` deep petrol and never
  black.
- Opacity is the only tier control on `petrol`: `/100` headings, `/90` and
  `/80` body, `/70` the muted floor. Nothing below `/70` carries text - at
  `/65` contrast on ivory drops under 4.5:1.
- `--color-danger` is destructive only, and deliberately not terracotta: the
  brand accent is the primary action, so a delete button painted in it reads
  as the thing to press.
- **Reduced motion comes from `lib/use-reduced-motion.ts`, never from
  `motion/react`.** Motion's hook answers differently on the server and on
  the client's first render; under the setting that left every section
  heading masked and invisible (measured 2026-09-24). The local hook answers
  `false` through hydration and the real preference on the render after.

## Comments

This codebase explains **why**, not what: the reasoning, and the alternative
that was rejected. Match that density. Do not strip existing comments while
editing around them, and do not replace one with a restatement of the code.

## Verifying

`npm run dev`, `npm run build`, `npm run lint`, `npm test`. A clean `build`,
`lint` and `test` is the gate - run all three before reporting a change done.

`npm test` is Node's own runner (`node:test`) on `tests/*.test.ts`, with no
framework and no compiler: Node 24 strips the types, and
`tests/loader/resolve.mjs` supplies the `@/` alias and extensionless imports.
It covers logic, not components - Node cannot load JSX. Mock `fetch` rather
than the network; set `NEXT_PUBLIC_FIREBASE_*` before importing anything
under `lib/firebase/`, which reads them on first import.

Turbopack's cache goes stale after routing changes ("Failed to write app
endpoint"): `rm -rf .next` and restart.

## Environment

- **Non-ASCII dies in shell arguments on this machine.** Georgian passed as a
  shell argument arrives as one `?` per character. Write a `.mjs` file and
  read the result back from a file instead.
- DNS is at Vercel. GoDaddy is registrar only; every record goes in the Vercel
  panel.
- `/api/translate` drafts the other four languages from `ka` through MyMemory.
  It handles Georgian, but: there is a 500-character cap per request, it can
  return a warning string in place of a translation, and its match score means
  nothing. A draft is always a draft.
- **The lari rate comes from the National Bank** (`lib/fx.ts`, read in
  `lib/fx-read.ts`), cached an hour like settings. The panel's `usdToGel` is
  the fallback when NBG does not answer. The endpoint's `currencies=` filter
  returns `[]` without a `date`, and `rate` is per `quantity` (RUB per 100) -
  both handled there. NBG sends no CORS headers: read it on the server.

## Scope

`lib/settings.ts` is not a CMS and should not drift into one on its own. It
holds what changes without a developer (the phone numbers) and the fallback
lari rate for when the National Bank does not answer.

**Business parameters are edited in the panel** (the user's decision,
2026-09-27): a page's selling copy, prices, packages, brokers, partners and
PDFs, so that changing them needs no developer. Page copy lives in
`pages/{id}` with a fixed shape per page (`lib/pages.ts`), falls back field
by field to the repo's words, and is five-language like everything else.
Interface text - buttons, labels, errors - stays in `lib/dictionary.ts`.

This is a default, not a veto: if the user asks for a field here, add it - and
remember it also needs its key in `firestore.rules`, published.
