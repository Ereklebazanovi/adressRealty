# Assistant, stage 2b: links in, files out

Read `AGENTS.md` (the assistant paragraph) and the stage 2e report first.
**Write the design note first** (`docs/handoff/codex-ai-chat-stage-2b-design.md`,
about one page) and **stop for Claude's review** before building.

## Why

Developers send the office links, not files: a public Google Drive folder
(Cinema City: folder `1iQ9vocuEqvjWKJ00GYaYFXXE6eDAd5M-`, with subfolders
Brochure, Renders, Presentation, Price List, videos), a Drive file, or a
Google Sheet (Tbilisi Acres' price list was one). Today the assistant only
takes dropped files, so a founder must download everything first. That is the
first step where Gubi and Emin will stop. Videos stay a separate developer
step and are out of scope.

## The one design rule

**A link becomes ordinary attachments.** After the office picks files from a
link, they enter exactly the path a dropped file takes today: the browser
pipeline (`lib/ai-import-prepare.ts`: PDF page render, workbook read, image
flatten), the original kept in this browser's IndexedDB (picture cuts render
from it locally), staging, counting, spending, checks. Nothing downstream
changes. The model never fetches a URL and never sees one as an instruction.

## What the office sees

1. Pasting a Drive/Sheets link into the composer (alone or with text) shows a
   compact picker: file names, types, sizes, one level of subfolders.
2. Sensible defaults: price lists, presentations, brochures, sheets and images
   selected; videos and contracts listed but unselected, with the plain line
   that videos are added separately. Totals visible before downloading.
3. Selected files download with progress, then appear as attachments; the
   office sends the message as usual.
4. A link that is not public says so in plain Georgian, with the one fix
   (Drive: share as "anyone with the link"). Never a technical error.
5. Other links (web pages, flat.show) keep today's behaviour: ask for a file
   or a screenshot.

## Constraints the design must solve, and evidence for each

- **No CORS on Drive downloads**, so the browser cannot fetch them; a server
  step is needed. It must be owner-authenticated, fetch only an allowlist of
  Google hosts (no SSRF: no arbitrary URL, no redirect outside the allowlist,
  no private IPs), enforce content-type and size caps, and never log content.
- **Size.** Real files: price list 1.7 MB, presentation 19 MB, brochure
  90 MB, videos 50-220 MB. Vercel function bodies are limited (check the
  current limit in Vercel's docs, do not assume). Propose how large files
  reach the browser within it (for example ranged chunks proxied and
  reassembled in the browser, if Drive serves Range) and a per-file and
  per-link cap with a plain refusal above it.
- **Folder listing**: keyless (`embeddedfolderview`, worked on 2026-10-07 but
  undocumented) versus the Drive API v3 with a free restricted API key (a
  Sensitive Vercel variable). Recommend one; name the failure mode of each.
- **Google Sheets**: public export as `.xlsx` into the existing workbook path.
- **Cost**: no new paid service; Vercel bandwidth per large file estimated.
- **Privacy**: developer files pass through our server only in transit; no
  new storage. Say so in the note.

## How to prove it (hard requirement, as in every assistant brief)

Mocked tests are necessary but not sufficient. Before reporting done, run and
paste the output of:
1. the free real tool-schema check (`artifacts/qa/check-tool-schemas.mjs`);
2. Rules API compile + `:test` of every new or changed Firestore write from
   the exact payload (owner allowed, other broker denied), if any;
3. the real Cloudinary contract check for any upload path touched, if any;
4. a **real, free** fetch through the new server step against the public
   Cinema City folder: list it, download the price list and the 19 MB
   presentation into a browser test, and show they produce the same parts as
   the same files dropped locally (`Desktop\Cinema City\`). Also a private or
   missing link refused with the plain line.
No paid model call is needed for this stage; do not make one.
Mocks keep enforcing what real services enforce; a new gap is fixed in the
mock in the same commit. Claude re-runs the real checks before pushing.

build, lint and test clean; screenshots at 390 px and 1440 px of the picker,
progress and the refusal. Commit, do not push.
