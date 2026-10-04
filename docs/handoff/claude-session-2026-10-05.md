# Handoff to the next Claude Code session (2026-10-05)

## 0. Language: read this first

**Reply to the user ONLY in Georgian. Every reply, every sentence: explanations,
tables, step lists, apologies.** Only code, commit messages, Codex briefs and
prompts meant to be pasted into Codex are in English, and you introduce each
of them in Georgian. The previous session kept slipping into English after
reading English tool output or Codex reports; the user had to ask more than
twenty times and ended the session exhausted by it. Check the language of
every reply before you send it.

## 1. Who you are working with

- The user, Erekle, built the site alone and relays two founders, **Gubi and
  Emin** (equal weight). The founders are not technical. Use they/them for
  everyone.
- He is tired after a long night in a confusing admin flow. Be short, concrete
  and calm. **One action at a time**, then wait for his screenshot. Never give
  ten steps when two will do.
- Admin panel work is laptop work: do not ask him to test the admin on a phone.
- The contract is 2,100 GEL and nothing has been paid yet. He has decided to
  fit the new features into that price as goodwill. Do not nag about money;
  if it is relevant, one sentence at most.
- He sometimes relays Gemini's advice; check it against the code and facts,
  it invents claims.
- Read `AGENTS.md` in full before any edit, and the auto-memory index
  (`MEMORY.md`) that loads with the session.

## 2. Where the site stands (live at https://adressrealty.com)

- **Tbilisi Boulevard** is live: 317 apartments, parking ($22,000 per space,
  207 spaces), the developer's 3D loop and two films (self-hosted under
  `public/projects/tbilisi-boulevard/`, no YouTube), per-apartment drawings.
  Drawing rule: a drawing counts as an apartment's own plan only when that
  apartment's number is written on it; area matches are captioned as a
  similar-sized example (see `AGENTS.md`). C block has no drawings at all;
  the founders were asked to get them from the developer.
- The site's WhatsApp number is the founders' **501 00 04 66** (it was the
  user's own number until 2026-10-02).
- **Open:** `LEAD_ALERT_EMAIL` (Vercel, production) still sends lead emails to
  the user's own Gmail. He has not yet said which address should get them
  (suggested: info@adressrealty.com). Changing it needs a redeploy.
- Vercel Pro is on the **user's own account** together with ~11 other
  projects; usage is tiny (~$1.50 of the included $20). Video traffic stays
  well inside the 1 TB. At handover the project should move to the client's
  Vercel account or hosting becomes part of a monthly fee.

## 3. The AI import in the admin panel (built 2026-10-04/05 by Codex)

- New project guide, step 1 "დეველოპერის ფაილები": drop Excel/CSV/PDF/images,
  get a cost estimate, approve, Claude Opus 5.5 reads, results go into the
  existing review screens, nothing is saved without the office's
  confirmation. Plain spreadsheets take a free path with no AI.
- Guards: signed quotes, $3 per step, $10 per package, no automatic retries,
  broker-only route, key only on the server. Files: `lib/ai-import*.ts`,
  `app/api/admin/ai-import/route.ts`, `components/admin/package-import.tsx`.
  Codex reports: `docs/handoff/codex-ai-import-*.md`.
- Anthropic account: Claude Console under **adressrealty@gmail.com**
  ("Adress Realty's Individual Org"). **The user's own card is attached**,
  auto-reload is off, the monthly spend limit was raised to about $10.
  About **$15 of credit remains** (valid for a year). `ANTHROPIC_API_KEY` is
  in Vercel (Sensitive) and `.env.local`. Never print it.
- The founders sent the Gmail password for that account in a chat; the user
  was advised to have them change it and enable 2-step verification. Do not
  ask for or repeat it.
- Tbilisi Boulevard acceptance: 317/317 apartments matched, $0.94.

### What went wrong on the first real project (Tbilisi Acres), and is NOT fixed

1. The UI is confusing for a non-technical office: buttons that seem to do
   nothing (the result is already open lower on the page); answered questions
   vanish and cannot be changed; results hide under "წინა წაკითხული ფაილები";
   the guide sends you back to step 1 to add a second file; "შემდეგი" is
   clickable while reading; no single clear "do this now" line. The user
   calls it "a hell" and does not want it patched piecemeal.
2. Page 3 of the price list (block 4, 38 apartments) failed twice with
   "ამ გვერდის ყველა ბინა ვერ დადასტურდა" even after the retry; cause
   unknown. The page is clean (all 38 rows priced, no red rows; N24 has a
   price with cents, $501,618.50, which is one suspect; the strict page check
   in `lib/ai-import.ts` around line 108 is another). Block 4 was then
   loaded from a CSV made from the PDF's text layer, for free.
3. The first full run lost $1.66 when one part hit max_tokens and the whole
   package was discarded (fixed since: paid parts are kept).

## 4. Tbilisi Acres (phase 2): what Codex is doing right now

Material: `C:\Users\admin\Desktop\აკრები\` (prices `ფასები .pdf` with a space
before ".pdf", 3 pages = blocks 2, 3, 4; `ბლოკი 2/3/4.pdf` = whole-floor
plans, not per-apartment drawings; presentations; two WhatsApp images; a
construction video; `ბლოკი 4 - ცხრილი.csv` made by Claude, 38 rows, exact).

Codex was asked (in a new Codex chat) to add the project **itself, without
calling the Anthropic API**: read the price PDF's text layer, 129 apartments
(45 / 46 / 38), block names like "ბლოკი 2-სადარბაზო 1", full area (კვმ),
full price rounded, plans "1/2/3 საძინებელი", views empty, status available;
N1, N2, N28, N29 in blocks 2 and 3 (red rows, no price) as reserved without
price. Project "Tbilisi Acres", slug `tbilisi-acres`, public, Tbilisi,
construction, handover 2030 Q4 (provisional), 7 floors, texts from Emin's
message (about + payment terms as prose in `highlight`), photos: aerial
render as main, masterplan in the gallery. No drawings, video or parking.
Backup + updateTime precondition, validate with the site's parsers, redeploy.

**Your first job when the user pastes Codex's report:** verify it on the
live site, the way the previous session verified every Codex job:
- the board: 129 apartments, 45/46/38 per block, the four reserved ones,
  prices spot-checked against the PDF (render pages with pdf.js in headless
  Chrome; `pdftoppm` is not installed);
- the "from" price should be **$98,040** (1 bedroom, block 2), 2 bedrooms
  from $159,341, 3 bedrooms from $238,800;
- photos load, texts follow the copy rules in all five languages, the card
  on `/en/projects` and the project page look right at 390px and 1440px;
- nothing else in Firestore changed. Then tell the user, in Georgian, what
  is right and what to fix.

Questions for Emin (tomorrow, not blocking): the handover quarter; whether
N1, N2, N28, N29 are reserved or sold; what the red rows mean; the developer's
name if Codex could not find it; 1-2 good render or drone videos (not the
construction phone clips). The office can fix these in the panel in minutes.

## 5. The decision on the table: how the founders add projects from now on

Not decided yet. The previous session proposed a combination:

1. **Chat in Claude Desktop with a "bridge" to the site** (the user's idea):
   a remote MCP connector on our Next.js site, per-broker authentication,
   tools that list projects, read a project, and create or update a **draft**
   (board, facts, photos, texts), all validated by the site's parsers.
   Publishing stays one click in the panel; the bridge never deletes and
   never publishes. Founders pay Claude Pro (~$20/month) instead of per page.
   Risks: a few days to build; one-time setup by the user; Pro's 5-hour
   limits; check the account's privacy setting (or a Team plan).
2. **Until then, a paid service:** founders forward the developer's files to
   the user, who uploads them with Codex or Claude.
3. **Not recommended:** redesigning the current import screen piece by piece.
4. **Always:** ask developers for prices in our Excel template; the free
   path already reads it with no AI and no questions.

The user leaned towards 1 + 2 + 4. If they confirm, the next deliverable is
a Codex brief for the bridge (write it like the earlier briefs in
`docs/handoff/`: why, what exists, what to build, guards, how to prove it,
done means). Keep the $15 of API credit for later.

## 6. How the previous sessions worked (keep doing this)

- Codex builds from a brief in `docs/handoff/`; Claude reviews its diff, runs
  `npm test`, `npm run lint`, `npm run build`, checks the live site, and
  reports in Georgian. Codex prompts are given to the user in English, in a
  code block, introduced in Georgian.
- Live data writes only with the user's explicit go, always with a backup in
  `C:\Users\admin\Documents\adress-realty-backups\` and an updateTime
  precondition, through the Firebase CLI owner login (never print tokens).
  The pattern is in `artifacts/motion/write-live-motion.mjs` (gitignored,
  local).
- Non-ASCII in shell arguments arrives as "?": put Georgian paths and text
  in a script file, not in a command line.
- Never print secrets (`.env.local`, tokens, keys).
