# Assistant, stage 2e: the assistant checks its pictures, the office sees them

Read `AGENTS.md`, `codex-ai-chat-stage-2d-design.md` and the stage 2d Part B
report first. Report in `docs/handoff/codex-ai-chat-stage-2e-report.md`.

## Why

The first real picture edit (Cinema City, conversation c36dd713, 2026-10-07,
35 cuts, $0.85) mostly worked: five type photos from presentation page 15,
30 drawings whose proposed numbers all match their printed labels, market
rate $4,819. But 8 drawings were unusable: 401, 407, 408, 415 and their
floor 8 twins 801, 807, 808, 815. Those apartments are labelled beside the
plan with a horizontal leader line, and the box cut the apartment in half.

Nobody in the product could have noticed:
- the model never sees its own cuts (`ASSISTANT_SYSTEM`: "complete freely in
  the browser, without another model read");
- the preview folds 30 full-width pictures behind "ნახაზები · 30", with 30
  separate confirmation buttons.

Claude found the 8 by downloading every cut, and the user then had to type a
prompt Claude wrote. The founders (Gubi and Emin) must be able to do this
themselves, without writing prompts and without relaying through the user.

## Part 1: one check of the pictures, after they are cut

**The user's decision (2026-10-07):** one check, counted before it is sent;
a bad picture is re-cut at most once. This is a deliberate, bounded exception
to "never retry/resume a paid call automatically". Nothing else changes that
rule.

Flow:

1. An office turn produces cuts, and the browser completes them as today
   (free).
2. When every cut of that office turn is applied or skipped, the browser
   starts exactly **one** check request for that turn. It runs automatically,
   once.
3. **Counted first:** `count_tokens` with the real images, the same
   reservation path as a turn, and a hard cap of **$0.50** per check
   (input + output). It must fit the conversation ceiling, and it counts as one
   of the 25 calls.
   - If it does not fit, it is not sent. The pictures are marked
     "შეუმოწმებელი" and the office sees why, in one plain line.
4. **What the model sees:** the conversation so far (the cached prefix, which
   already holds the source pages), plus one new user message. For each cut
   of that turn, the message carries:
   - its cut id and purpose;
   - its target: the plan name, the apartment number and printed label, or
     the photo kind;
   - the unpadded box it asked for;
   - the **picture actually uploaded**, reduced to a long edge of at most
     768 px.

   The model must judge the exact registered asset, not pixels the browser
   claims are the same. Recommended: the server fetches a fixed
   `c_limit,w_768,h_768` derivative of the registered original. For VIP it
   is signed server-side and never stored or sent to the browser. Report the
   credit cost. If you choose another source, show why it cannot be
   substituted.
5. **What the model answers:** one new tool, for example
   `review_picture_cuts`. It returns a verdict per cut: `ok`, `recut` with a
   new box on the **same page**, `remove`, or `doubtful`, each with a short
   plain Georgian reason. Criteria by purpose, which also go into the cut
   prompt:
   - **Drawing:** the whole apartment the leader line ends in is inside, and
     so are its printed number and the leader line. Neighbours may show:
     floor plates make that unavoidable.
   - **Plan picture:** the single photo of that type, not a page layout or
     text.
   - **Photo:** one image, not a collage or text.
6. **Code turns the `recut` verdicts into cuts**, not the model:
   - same source page, `replace_image` = the checked picture;
   - purpose and target unchanged, so a re-cut can never change an apartment
     number or a plan;
   - the browser completes the re-cuts as today.

   Re-cuts are **never checked again**. They are shown as
   "ხელახლა ამოჭრილი" for the office to look at. A cut is re-cut by the check
   at most once per conversation. Further re-cuts come only from an office
   message, as today.
7. **`remove`** takes the picture out of the proposal, free and in code. The
   asset stays in the manifest for the existing cleanup.
8. **`doubtful`** keeps the picture and shows its reason.
9. Re-cut drawings lose their number confirmation (existing rule).
10. **Limits:** re-cuts count toward the 200 cuts per conversation. They
    belong to the check's own turn key, so they are bounded by the original
    turn's 40. The check itself counts toward the 30 calls per hour.
11. **Failure:** network errors, refusals and truncation are not retried. The
    pictures stay "შეუმოწმებელი", and an office button
    "სურათების შემოწმება" may run the check once. That is an office action,
    the same single check.
12. **Storage:** verdicts live in the cut manifest
    (`assistantCuts/{uid}/conversations/{id}`), never in spending records. A
    new top-level manifest key is a rules change: name it and give the
    publish command.

Also tighten the existing cut instructions from this evidence: when a label
sits beside the plan with a horizontal leader line, the box must hold the
label and the entire apartment the line ends in.

## Part 2: the preview shows the pictures

- After a turn that added or changed pictures, the pictures section opens by
  itself as a **grid of thumbnails**: 3 columns at 1440 px, 2 at 390 px.
  - Each thumbnail is captioned with its apartment number, plan name or photo
    kind.
  - Each carries a status chip: შემოწმებულია / ხელახლა ამოჭრილი /
    გადასამოწმებელი / შეუმოწმებელი. A doubtful picture shows its reason.
  - A tap opens it large (contain), the way a visitor sees an apartment
    drawing.
- **"ცუდია"** on each thumbnail, with reason chips: ბინა მთლიანად არ ჩანს /
  სხვა ბინაა / ნომერი არ ჩანს / სხვა.
  - Choices are collected, and one button "ხელახლა ამოჭრა (N)" sends a
    Georgian office message composed from them, visible in the chat as the
    office's own message.
  - That message runs a normal turn: `cut_page_picture` with
    `replace_image`. It is an office request, so it fits the existing rule.
    The founders never write a prompt for this.
- **"წაშლა"** on each thumbnail removes the picture from the proposal as a
  free, owner-authenticated store operation. It is not a model tool. Reuse
  the stage 1 validation.
- **Drawing numbers:** under the grid, one button "ვადასტურებ ნომრებს N
  ნახაზზე".
  - It confirms only drawings currently shown and not marked bad, doubtful or
    unchecked. Those keep their individual button.
  - Each confirmation stays a separate per-drawing record.
- In an edit's "იყო → იქნება", a replaced picture shows before and after.
- Update `AGENTS.md` (the assistant paragraph) with:
  - the check exception;
  - re-cuts are never re-checked;
  - bulk confirmation of shown drawings;
  - free removal.

If you would deviate from this brief in a way that changes cost, rules or
how numbers are confirmed, write a half-page note in the report and stop for
review. Otherwise build.

## Part 3: proof (hard requirement)

Mocked tests are necessary but not sufficient. Four failures on the first
live runs came from mocks more lenient than the real services. Before
reporting done, run each of the following and paste its output into the
report:

1. **Tool schemas, free:** `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON
   --import ./tests/loader/register.mjs artifacts/qa/check-tool-schemas.mjs`.
   It runs `count_tokens` against the real API and must include the new tool
   and a check request carrying images.
2. **Firestore rules:** a Firebase Rules API compile, plus a `:test`
   simulation of every new or changed Firestore write.
   - Build each simulation from the exact payload the code sends: the owner
     is allowed, another broker is denied.
   - No script exists yet. Write `artifacts/qa/rules-test.mjs`, reusable,
     with the owner token from `artifacts/tbilisi-acres/live-access.mjs`.
     Never print tokens.
3. **Cloudinary:** the real contract check for every upload or fetch path
   touched, on the `artifacts/qa/cut-upload-check.mjs` pattern: upload one
   tiny image, verify, delete. That includes the check's derivative fetch,
   public and authenticated.
4. **One paid smoke run, only after the user's explicit go:**
   - on a tiny fixture: page 1 of
     `C:\Users\admin\Desktop\Cinema City\Cinema City Price List.pdf` alone;
   - cut 401 and two other drawings, then let the check run;
   - capped at **$0.20** in total: estimate first and do not send if the
     estimate exceeds it;
   - report the actual cost from usage and the verdicts.

The test mocks must keep enforcing what the real services enforce:
- request-time `updatedAt`;
- reordered map fields;
- no top-level `anyOf` in a tool schema;
- no Files API sources in `count_tokens`.

When a new gap is found, fix the mock in the same commit.

Also:
- `npm run build`, `npm run lint` and `npm test`, clean;
- screenshots at 390 px and 1440 px of:
  - the grid with every status chip;
  - the "ცუდია" choices and the composed message;
  - bulk confirmation;
  - a VIP drawing;
- a free local demonstration: a mocked `recut` verdict for 401 on page 1,
  with the before and after cuts shown as images in the report.

Commit, do not push. Claude re-runs 1-3 before pushing and before asking the
user to test.
