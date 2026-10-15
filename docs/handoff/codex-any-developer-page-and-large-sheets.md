# Codex brief: any developer page, large Google Sheets, clear refusals (2026-10-15)

Read `AGENTS.md` in full first, then
`docs/handoff/codex-flatshow-and-developer-pages-report.md` (your previous
work, now committed as 2ac4585). Reply to the user (Erekle) only in Georgian,
short, one step at a time. Code, commits and this folder stay English.

**Commit before you deploy.** Last time the flatshow work was deployed from
the working tree with no commit, so production ran code git did not have;
the next ordinary push would have removed it. Every deploy must be a pushed
commit (`git push origin main`; Vercel builds from git).

## Why
Emin (founder) works with several developers. Each publishes differently.
The assistant now reads files, Drive, showfiles, flatshow and next-property.com
pages. Anything else stops him. The user wants this to work for other
developers too, and wants large Google Sheets to just work.

## 1. Any public developer page as text
- Extend the developer-page reader from the next-property.com allowlist to
  any public HTTPS page the office pastes, with the protections you already
  use in `lib/assistant/link-transport.ts`: HTTPS only, public addresses only
  (resolve and refuse private/reserved ranges on every hop), manual redirects
  re-checked, no credentials or cookies, size/time caps, text/html only,
  signed owner tickets. Keep the Google, showfiles and flatshow paths as they
  are. Record the security reasoning in the file header and AGENTS.md (this
  widens a recorded allowlist decision; the user asked for it on 2026-10-15).
- Visible text only (strip script/style/nav/footer), capped, attached as a
  page-text source named after the page title and host.
- If a page is a JavaScript catalogue whose apartments are not in its HTML
  (flatshow was one), detect "no apartment-like content" and say so plainly
  in Georgian: this catalogue cannot be read yet; attach the price list file
  or a screenshot of the board with its colour legend. Never a stuck chat,
  never a silent empty table.
- Do not add per-platform adapters beyond flatshow now; the user will bring
  the founders' developer list. Make adding one a small, isolated module
  (like `lib/assistant/project-pages.ts` for flatshow).

## 2. Large Google Sheets without manual download
- When the Drive API export refuses (exportSizeLimitExceeded, see
  `LINK_COPY.exportLarge`), fall back to Google's ordinary public export
  `https://docs.google.com/spreadsheets/d/<id>/export?format=xlsx` (anyone-
  with-link sheets). It redirects to a googleusercontent host: allow exactly
  the needed host pattern for that redirect, re-checked per hop, signature
  checked (PK zip), size capped at the existing workbook cap. If the fallback
  also fails, keep today's plain message.
- Prove it with a real public sheet large enough to exceed the API export
  limit (or a real one the user supplies), free, no model call.

## 3. Status of what remains a developer step
- Videos stay a developer step (AGENTS.md). When the office asks for a video,
  the assistant must say in one plain line that videos are added by Erekle and
  how to send them (the link), not ask follow-up questions.

## Proof and gates
- Unit tests for the new reader (private IP refusal, redirects, caps, text
  extraction, JS-catalogue refusal) and the Sheets fallback.
- Real free reads: one ordinary developer page that is not next-property.com,
  one JS catalogue page that must produce the plain refusal, one large public
  Google Sheet through the fallback.
- Browser QA with mocked identity/model in the pattern of
  `artifacts/qa/emin-oriental-flow.mjs`.
- Free tool-schema check if the prompt changes. No paid model call and no
  live data write without the user's explicit yes.
- build, lint, test; commit; push; verify Vercel Ready and the panel; report
  in `docs/handoff/codex-any-developer-page-and-large-sheets-report.md`.
