# Codex brief: finish the panel assistant for the founders (from 2026-10-09)

Read `AGENTS.md` in full, then this file, then all of
`docs/handoff/claude-session-2026-10-08.md` (its sections 5-7 are the
verification gate, gotchas and useful places). Reply to the user (Erekle) **only in Georgian**,
short and calm, one action at a time; he is tired after long sessions. Code,
commits and `docs/handoff/` files stay English.

Claude's limits are running out, so **you own this to the end**, including
deploys (see "Deploying" below). Claude may review later.

## Full context: Claude is gone after this, you are the only builder

Claude's weekly limit is spent; assume no Claude review. Read ALL of
`docs/handoff/claude-session-2026-10-08.md` (not only sections 5-7) and this
file. What follows is what Claude knew that is not written anywhere else.

**The mindset: we are closing, not expanding.** The user wants the assistant
finished and handed to the founders, then the project closed. No new features,
no redesigns, no "while we are here". Fix what blocks a founder, verify it
live, stop. New ideas (Gubi's visitor-facing "dealer AI" from aipo.ge, NEXT
catalogue auto-sync, a car "dealer AI" for Gubi's other business) are
separate future projects, after payment. If the user asks for one, say so
kindly and ask whether he really wants it now.

**Why closing matters to him.** Contract 2,100 GEL (3 x 700), all three
stages delivered, **0 GEL paid** as of 2026-10-09. Everything beyond the
contract (VIP, selections, board, assistant, five languages...) is included in
the 2,100, by the user's decision. On 2026-10-09 he sends the founders a
delivered-work PDF (Desktop: "Adress Realty - შესრულებული სამუშაო.pdf",
source `artifacts/report/`) and asks firmly for payment. Do not nag about
money; do not add scope; if asked, help with wording.

**How often we got stuck, and why (do not repeat these):**
- Mocks passed while live failed, five times in the assistant alone: REST
  `:beginTransaction` refused to a Firebase ID token (403), route errors
  invisible in logs, the picture check resending the whole conversation
  (always over its cap), output allowance sized by one sheet, open
  conversations breaking after a prompt change (thinking re-bind). Rule:
  a path never run against the real service is untested. Check real schemas
  (free count_tokens), real rules (`:test`), real uploads, production logs.
- Founder friction, 2026-10-08 (Emin's first solo edit): he could not see
  where to confirm on a laptop, an open question silently blocked confirm,
  answering it cost money, his NEXT links were refused, NEXT's "not available"
  had no status, a status notice repeated three times, and nobody could see
  his chat. All fixed that night except confirm visibility (Part 1 here).
  Expect the next founder run to find one or two more of this kind: plain
  words, obvious next step, nothing silent.
- Data traps: developer files contradict themselves (Downtown: floor column
  says 1 for floors 2-3, one area typo); always give the LATEST price list
  (Cinema City's Drive price list was July's and caused the "wrong numbers").
  NEXT's own catalogue marks its "NOT AVAILABLE" apartments as SOLD
  internally; the founders still want them shown as unavailable.
- Process traps: Codex once touched public files outside its brief; keep
  every change inside the task. Turbopack cache goes stale after routing
  changes (`rm -rf .next`). Windows: Georgian in shell arguments becomes "?",
  write a `.mjs` and read results from a file; CRLF files; `$` tokens in a
  JS replace string corrupted `firestore.rules` once (use a function
  replacer). Claude Code's auto mode blocked live owner writes; the user
  approves outward actions himself.

**The people.**
- Erekle (the user): web developer, built this alone, friend-level client
  relationship, tired after long sessions. Georgian replies only, short,
  concrete, one action at a time, then wait for his screenshot. When he is
  lost, restate in three lines where we are. Use they/them for everyone.
- Gubi (also Kurban) and Emin: founders, equal say, not technical. Gubi
  mostly on a Samsung phone, gives specs by circled screenshots and voice
  notes, sends strategy ideas in late-night bursts; confirm back what you
  understood before building anything he asks. Emin on a laptop, careful
  with numbers (his Word list of Cinema City corrections was exact). Both
  read Georgian; office copy in the panel is Georgian only.
- Emin signs in with the office account (uid `MoGbbA…`), Erekle with his
  own (`mA4sJR…`). Both are admins.

**Facts that live only in Claude's memory:**
- Brand "Adress Realty", one d, in all visible copy; internal ids keep
  "address". Premium, never boutique; apartment/ბინა, never lot/ლოტი; the
  agency covers all Georgia; no em dashes in visible copy; palette and
  typefaces are locked (from the logo).
- Lead alerts go to adressrealty@gmail.com and the user's Gmail;
  info@adressrealty.com has no mailbox, never use it.
- DNS is at Vercel (GoDaddy is registrar only). Vercel Pro ($20/month) is
  the user's plan for all his projects, not this site's usage.
- Anthropic account adressrealty@gmail.com, the user's card, about $3 left;
  the founders are to take over billing.
- Firebase CLI owner login is `ebazanovi@gmail.com` (use `--account`).
- Live owner reads/writes: `artifacts/tbilisi-acres/live-access.mjs`
  (read-only helper; a write needs the user's yes and an `updateTime`
  precondition, plus a local backup of what you overwrite). Owner writes
  from scripts do not refresh the public cache; pages revalidate within an
  hour, or a panel save refreshes at once.

## The result the user wants

Gubi and Emin (the founders; not technical; Emin works on a laptop, Gubi on a
Samsung phone) add and edit ANY project themselves through
`/admin/assistant`, without Erekle relaying, without getting stuck, and
without surprises in cost. Done means: a founder completes a real add or edit
alone, it is correct on the live site, and they know how (one-page guide).

## Where things stand (live on 2026-10-09)

- Stages 1, 2, 2b-2e live. Since 2026-10-08 evening also live: Drive links
  (two folder levels, big folders start unchecked, OLD folders unchecked,
  extensionless Drive files named by MIME), showfiles.net developer links in
  one picker with apartment-number mapping, shared read-only office
  conversations (new ones only), free answers to assistant questions in the
  preview (picture questions no longer block confirm), the `unavailable`
  status everywhere, full-screen pinch/tap zoom on apartment drawings.
  Commits up to 53a2631 plus 5350cda (Claude's fix: applyEdit keeps published
  plan pictures while a picture question is open).
- **Emin's first real edit (Cinema City, 2026-10-08) succeeded**: 30
  apartments, terms, dates, amenities; verified live. Where he got stuck, and
  what fixed it: could not see his chat (now shared), open question blocked
  confirm and answering cost money (now free buttons), NEXT links refused
  (now accepted), "not available" had no status (now `unavailable`), on a
  laptop he did not find the confirm button (the preview is the right-hand
  column; "პროექტი" button exists only on the phone).
- Claude then wrote live data with owner scripts (approved by the user):
  Cinema City `layoutImages` = NEXT catalogue drawings for all 30 apartments
  (Cloudinary `address-realty/projects/cinema-city/plans/next-*`; backup in
  `artifacts/downtown/cc-layoutImages-backup.json`), and apartments 406, 801,
  807, 809, 810, 812, 813 set to `unavailable` (board backup
  `artifacts/downtown/cc-board-backup.json`). Board: 18 available / 5
  reserved / 7 unavailable.
- NEXT's public catalogue (flat.show) exposes every apartment's number,
  area, price, status and drawing for Cinema City; see
  `artifacts/downtown/flatshow.mjs` and `cc-catalogue.txt`. Not used by the
  assistant; a possible later feature, not part of this job.
- **Tbilisi Downtown** (NEXT) is a half-finished new-project proposal in
  Erekle's own conversation (draft `57380a6c-…`, owner `mA4sJR…`, created
  before sharing existed, so only Erekle sees it). It holds 64 of 85
  apartments from "Commercial Proposal, TB Downtown.pdf" (Drive folder
  `1nRLuNew9wvCc2TdorvJg1o8QE6eBTKtD`, price list in subfolder
  `1Lbc-S4vzDGpyFVkyiXttiaqn0_5NFvvU`). Missing: C403 and E201-E310. The
  assistant asked 8 questions; Claude found the answers in NEXT's own files
  (building permit, price list, FAQ docx). The ready answer text is at the
  end of this file.
- **Money:** Anthropic balance is about **$3** (adressrealty@gmail.com,
  Erekle's card, monthly limit raised). The founders are to add funds and
  move billing to their card. Never start a paid call without the user's
  explicit yes in the current conversation, and say the expected cost first.

## The work, in order

### 1. Make confirming impossible to miss (small, free)
On a laptop the confirm button must be visible without scrolling the long
preview (sticky footer of the preview column, if it is not already), and
after a successful confirm the chat says plainly in Georgian that the site
was updated, with a link to the live project page. Check that a confirmed
edit refreshes the public page immediately (revalidation), as the panel's
own saves do; Emin looked at the site and saw nothing because he had not
confirmed, but verify the refresh path anyway. Screenshots at 390 and 1440.

### 2. A one-page founder guide, in the panel (free)
A short "როგორ მუშაობს" help reachable from the assistant screen (a link or a
folded panel), Georgian, for Gubi and Emin. Cover: start a new chat; paste a
Drive folder or NEXT links, or drop files, pick only the price list and a few
photos; write in plain words what you want; answer the assistant's questions
(free buttons in the preview); check "იყო → იქნება"; press confirm; statuses
(თავისუფალი, დაჯავშნილი, გაყიდული, მიუწვდომელი); always give the LATEST price
list; a status-only update can be a screenshot of the developer's board;
videos: send the link to Erekle; cost about $1-4 per project and the $4
per-conversation ceiling (accept one $2 raise, then ask Erekle); colleagues
can read each other's chats; whom to write to when stuck (Erekle). Keep it to
one screen on a laptop. Office copy rules apply (no em dashes, "ბინა").

### 3. The real end-to-end test: finish Tbilisi Downtown (paid, with the user)
Guide Erekle step by step; one action at a time; wait for his screenshot.
1. He opens his Downtown conversation in `/admin/assistant` and sends the
   answer text below. Before he sends, tell him the expected cost (about
   $1-2) and that the balance is about $3.
2. Answer any further questions with the free preview buttons where possible.
3. When the preview shows 85 apartments and no blockers, he checks and
   presses "საიტზე განთავსება". Drawings: the price list pages each carry the
   apartment number beside the plan; numbered drawings need the office's
   confirmation in the picture grid. If money runs out before drawings, it
   is acceptable to publish without drawings and add them later.
4. Watch production while he works:
   `npx -y vercel@latest logs --since 30m --json` and look for
   `/api/admin/assistant` failures (a turn's failure is inside a 200 stream;
   read the logged message). Fix real failures, deploy, then let him retry.
5. Verify live with an owner read (`artifacts/tbilisi-acres/live-access.mjs`,
   read-only): 85 apartments, blocks A/B/C/E, C403 85.4 m2, E2xx floor 2,
   E3xx floor 3, statuses available, prices equal the PDF. Report
   mismatches; do not fix live data without the user's yes.

### 4. Billing handover (instructions only)
Give Erekle a short Georgian message for the founders: create or use their
own Anthropic account card, or add their card to adressrealty@gmail.com's
billing (console.anthropic.com → Settings → Billing), and keep a monthly
limit (e.g. $30-50). No code.

### 5. Handoff
Update or add `docs/handoff/` notes with what changed, live checks, and any
open issue, so the next session (Claude or you) can continue.

## Deploying (you may, Claude is unavailable)
After every gate passes for a change: `git push origin main`, wait for the
Vercel production deployment to be Ready (`npx -y vercel@latest ls
adressrealty --prod`), smoke-check the live pages you touched and the
assistant API (unauthenticated GET should answer 401 with the Georgian
sign-in line), and read production logs for errors. Rules changes: compile and
`:test` (`artifacts/qa/rules-test.mjs`), publish with
`firebase deploy --only firestore:rules,firestore:indexes --account
ebazanovi@gmail.com`, confirm the live ruleset equals the file
(`scripts/verify-assistant-rules.mjs`). Any change to `ASSISTANT_SYSTEM` or
tools: run the free schema check
(`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import
./tests/loader/register.mjs artifacts/qa/check-tool-schemas.mjs`) before
pushing; open conversations continue through the existing `drop_block`
handling, and the next real turn is the test of it. Never force-push, never
rewrite history.

## Never
- Paid model calls without the user's yes; live writes without his yes.
- Changing the palette or typefaces; em dashes in visible copy; "lot";
  "boutique"; "Address" with two d in visible copy.
- Re-litigating decisions recorded in AGENTS.md (e.g. VIP service account
  stays read-only and VIP-only; old conversations stay owner-only).

## Answer text for the Downtown conversation (paste as Erekle's message)

```
1. თბილისი, ავლაბარი, ალექსანდრე წურწუმიას ქუჩა N10-12 (ძველი თბილისი).
2. 2027 წლის III კვარტალი (ნებართვით მშენებლობა 2027 წლის 12 სექტემბრამდეა).
3. 5 სართული.
4. C403-ის ფართი 85.4 კვ.მ-ია: ფასი $229,140 ამ ფართზე ემთხვევა მე-4 სართულის ფასს. ცხრილში 66.9 შეცდომაა.
5. E201-E210 მე-2 სართულზეა, E301-E310 მე-3 სართულზე. ფასიც სართულების მიხედვით იზრდება.
6. C405, C501, C502 სტუდიოებია. B502 2-საძინებლიანია.
7. ფაილში მხოლოდ თავისუფალი ბინებია. ყველა დაამატე თავისუფლად, სხვა ბინები არ დაამატო.
8. გადახდის პირობები ჯერ არ ვიცით, ცარიელი დატოვე. ინფრასტრუქტურა: საერთო გამწვანებული ეზო, OTIS-ის ლიფტები, Daikin-ის გათბობა-გაგრილება, Schüco-ს ფანჯრები, პირველ სართულზე კომერციული ფართები და რესტორანი.
```

Evidence behind these answers: building permit "თბილისი დაუნთაუნი.pdf"
(address; construction until 2027-09-12), the price list (C403's price per
m2 fits 85.4, not 66.9; E-block prices rise by floor while the floor column
says 1; the "Number of rooms" column says STUDIO for C405/C501/C502 and 2 for
B502), and `FAQ / Technical information/TBILISI DOWNTOWN - ENG.docx`.
