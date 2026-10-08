# Handoff to the next Claude Code session (2026-10-08)

Read this whole file, then `AGENTS.md` in full, before doing anything. It
supersedes `claude-session-2026-10-07.md` (still useful as history).

## 0. Language and manner

- **Reply to the user ONLY in Georgian.** Every reply. Only code, commit
  messages and files in `docs/handoff/` are English.
- The user (Erekle) is tired after long sessions and says so. Be short,
  concrete, calm. **One action at a time** for him, then wait for his
  screenshot or report. Explain in plain words, no jargon. When he is
  confused, restate where we are in the plan (section 4) in a few lines.
- Use they/them for everyone.

## 1. People and working mode

- **Erekle** (the user): web developer, built the site alone, friend-level
  client relationship. **Gubi (also Kurban) and Emin**: the agency's founders,
  equal weight, not technical, use phones a lot (Samsung/Chrome).
- **Goal:** Gubi and Emin add and edit ANY project themselves through the
  panel's AI assistant ("like claude.ai"), without Erekle relaying.
- **Codex is paused for this project** (user, 2026-10-08) after it finishes
  stage 2b. From then on **you build, verify and deploy directly**; the user
  needs Codex for another project. No more Codex briefs here.
- Permission: the user approves outward actions through Claude Code's
  permission prompts ("Yes"). In auto mode the classifier blocked owner writes
  to live Firestore; the user then switched to ask mode and said he is fine
  approving. Still ask before paid model calls, live data writes, Google
  Cloud/Vercel settings, deletes.
- Money: contract 2,100 GEL; nothing paid yet. On 2026-10-08 he asked the
  founders in their chat to settle it this week (listed the delivered scope).
  Do not nag; it is his conversation. Vercel shows ~$22/month: that is the
  **Pro plan $20** since 2026-09-18, not usage (all 15 projects ~$2.3, this
  one $0.48; `npx vercel@latest usage --group-by project`).

## 2. Live site (https://adressrealty.com)

Three public projects, all complete:
- **Tbilisi Boulevard**: 317 apartments, drawings, film + loop.
- **Tbilisi Acres** (phase 2, blocks 2-4): board **158** apartments
  (112 available / 16 reserved / 30 sold) from the developer's price list via
  the assistant (2026-10-08). Missing `updatedAt` had hidden it from the panel
  list; fixed (stamp + 3f03092).
- **Cinema City** (NEXT): 30 apartments, 30 numbered drawings, 5 clean type
  photos, $4,819/m², map `164 David Aghmashenebeli Avenue, Tbilisi`, motion
  (loop + 3 films in `public/projects/cinema-city/`, 8a59e1c).
- Language switch now uses plain anchors (7890df1): stale phone tabs after
  deploys used to drop the tap. The phone menu shows languages at the top.
- Footer contact email: the user was told `info@adressrealty.com` has no
  mailbox and to change it to `adressrealty@gmail.com` in the panel's
  settings. Verify on the live footer; if still info@, remind him once.

## 3. The panel assistant (`/admin/assistant`)

Stages 1, 2, 2c, 2d (A/B/C) and **2e** are live. 2e (picture self-check) was
proven in the real panel on 2026-10-08: 401/415 cut, checked ok, bulk
confirmed, applied ($0.40). The Acres edit was the first large edit ($2.50
incl. a $1.19 truncated first try).

Fixed on 2026-10-08 (each was a live failure the mocks did not catch):
- applyEdit used REST `:beginTransaction`, which Firestore refuses to a
  Firebase ID token (403). Now one atomic `:commit` with preconditions
  (98f27f7); mocks refuse REST transactions.
- Route failures were invisible in logs; now logged by message (fd7e55e).
- Picture check resent the whole conversation ($1-1.7, always over its $0.50
  cap); now standalone (794aace), then given thinking room
  (3,000 + 200/cut, max 10,000; 25cde2c).
- Status chips on already-published pictures, and an English internal label
  ("Previously broker-published drawing") shown to the office (c67f0f5).
- Output allowance looked at the largest sheet only; now sums all selected
  sheets; edits are told to merge only changed rows (6f85d92).
- **Any deploy that changes ASSISTANT_SYSTEM or the tools re-binds open
  conversations' thinking**; the API refused to continue them. `count` and
  `final` now use `drop_block` with the beta whenever history has thinking
  (de39c51). After a prompt change, the next turn of an open conversation is
  the real test of this.
- Mixed workbooks (other projects' sheets): edits use the project's own
  blocks; new projects ask once (f5921e8).

## 4. The plan (agreed with the user) and where we are

1. 2e picture check: **DONE**.
2. Tbilisi Acres edit: **DONE**.
3. **Stage 2b, links: IN FLIGHT.** Codex implemented it per
   `docs/handoff/codex-ai-chat-stage-2b-links.md` and the approved design
   `codex-ai-chat-stage-2b-design.md` (Drive API v3 with a server-only
   `GOOGLE_DRIVE_API_KEY`, bounded streaming proxy past Vercel's 4.5 MB
   buffered limit, picker in the composer, links become ordinary attachments,
   80 MiB per original, 160 MiB / 60 files per link, videos unselectable).
   The key was created by Claude on 2026-10-08 in project adressrealty-72be6,
   restricted to the Drive API, written to `.env.local` and to Vercel
   Production + Preview (sensitive). It lists the public Cinema City folder.
   Codex was finishing its real checks; its report goes in
   `codex-ai-chat-stage-2b-report.md`. **Your next job:** when the user pastes
   Codex's final message, review the diff yourself.
   - **Check carefully:** Codex's working tree also touched PUBLIC files
     outside the brief: `components/project/availability-board.tsx`, a new
     `components/project/apartment-drawing.tsx`, `lib/dictionary.ts`,
     `.env.example`. Find out why; anything not needed for links should be
     justified or reverted.
   - Re-run the real checks yourself (section 5), build/lint/test, push,
     then prove on PRODUCTION that a >4.5 MB file (the 19 MB presentation)
     streams through, and that a private link shows the plain refusal.
   - Then give the user one simple test: new conversation, paste the Cinema
     City folder link, pick the price list, see attachments appear. Do not
     publish anything from it; delete the conversation afterwards.
4. **Final founder-style test**: a new project added with ONLY a Drive link
   and plain words, no expert prompt. Ask the user whether a real next
   project exists; use it if so (otherwise a test that is not published).
5. **Founder guide**: one page in Georgian for Gubi and Emin: paste a link
   or drop files, answer the assistant's questions, check the preview,
   confirm; what pictures/statuses mean; costs (~$1-4 per project); videos:
   send the link to Erekle; who to write to when stuck. Write after 2b is
   live. Suggest they do the first 2-3 projects with Erekle watching.
6. Video stays a developer step (you): download from Drive, encode with
   ffmpeg (loop 6-10 s muted, films 1080p/720p, posters <= 250 KB, all
   <= 45 MB), commit to `public/projects/<slug>/` (immutable cache), then
   write `motion` with the owner script pattern. Cinema City (2026-10-07)
   is the worked example; scripts were in the session scratchpad, recreate.

The user's own wish (2026-10-08): finish the plan today so the founders can
add any project easily. Keep him moving through items 3-5 one step at a time.

## 5. Verification gate (always, before asking the user to test)

- Tool schemas (free real count_tokens):
  `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./tests/loader/register.mjs artifacts/qa/check-tool-schemas.mjs`
- Rules: `artifacts/qa/rules-test.mjs` (compile + exact-payload `:test`);
  publish with `firebase deploy --only firestore:rules,firestore:indexes --account ebazanovi@gmail.com`,
  then confirm the live ruleset equals the repo file.
- Cloudinary: `artifacts/qa/cut-upload-check.mjs`.
- Production errors: `npx -y vercel@latest logs --since 30m --json`, grep
  `/api/admin/assistant` and `"level":"error"`. A turn's failure is inside a
  200 stream; look at the `logs` message.
- `npm test` has one timing-sensitive test that occasionally fails once under
  full-suite load; rerun before believing it.
- Owner read access to live Firestore:
  `artifacts/tbilisi-acres/live-access.mjs` (`liveAccess()` returns
  `base, headers, get`). Never print tokens or keys.

## 6. Practical gotchas

- The main working tree is often dirty with Codex's uncommitted work. For a
  small production fix, use `git worktree add --detach <scratch>/x origin/main`,
  junction `node_modules` (`cmd //c mklink //J ...`), run tests/lint/tsc
  (`npx next typegen` first), commit, `git push origin HEAD:main`, then
  **remove the junction with `cmd //c rmdir` BEFORE `git worktree remove`**.
  Turbopack refuses to build through a junction; Vercel's build is the check.
- Files are CRLF; edit scripts must preserve line endings.
- Georgian in shell arguments becomes "?"; write a `.mjs` file.
- Vercel preview deployments are behind Vercel login (scripts cannot open
  them); verify on production right after deploy instead.
- Site cache: pages revalidate within an hour; any panel save triggers an
  immediate refresh. Owner writes from scripts do not.
- Anthropic account adressrealty@gmail.com, user's card, small monthly limit;
  tell the user before paid calls. Suggest moving billing to the founders'
  card (already suggested to them).

## 7. Useful places

- Cinema City Drive folder `1iQ9vocuEqvjWKJ00GYaYFXXE6eDAd5M-` (public);
  local material `C:\Users\admin\Desktop\Cinema City\` (incl.
  `type-photos-clean\`); Acres files `C:\Users\admin\Desktop\აკრები\`.
- Memory files under the user's Claude project memory carry the plan and
  rules (`ai-project-chat-plan`, `verify-assistant-against-real-services`,
  `claude-builds-codex-paused`).
