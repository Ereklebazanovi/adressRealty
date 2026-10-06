# Assistant, stage 2d: everything a project page can show, plus the first-run fixes

Read `AGENTS.md`, the stage 2 and 2c reports first. The first real project
(Cinema City, published 2026-10-06 through the chat for about $1.5) worked:
all 30 apartments matched the price list and the assistant asked instead of
guessing. It also showed where the assistant is too narrow. The office will
not know in advance what a developer sends; the assistant must be able to use
whatever is in the files.

## Part A: coverage

Anything a published project page can show must be reachable by the
assistant (motion excepted; video is a separate, later decision):

1. **Parking** (`ProjectDoc.parking`: spaces, area per space, price per space)
   and **plan badges** (`PlanBadge`) through the tools, validated as today.
2. **Market rate**: when the office has not set one, the proposal takes the
   same initial suggestion the guide uses (`projectFromImportedBoard`: the
   lowest $/m² among available priced apartments). Cinema City shipped with
   "price on request" per m² on its card because nothing set it.
3. **The main photo is not repeated** as the first gallery image.

## Part B: pictures that live inside PDFs

Developers put renders, type photos and floor plans inside PDFs. Cinema City's
price list prints a typical floor plan with every apartment number, and its
presentation (page 15) has an interior photo per residence type; the assistant
could see both and use neither, so the five plan cards and every apartment's
drawing stayed empty.

Proposed mechanism (challenge it in the design note if you see a better one):
when a PDF is staged, the browser also uploads each page as a high-resolution
JPEG to Cloudinary with the draft's access (public `upload` or VIP
`authenticated`). A new tool lets the model **cut a region from a page**:
page reference plus a box in page fractions, and a purpose (photo, plan-type
picture, apartment drawing). The cut is a Cloudinary crop transformation of
the page image's URL: no new file, no server work, no extra storage. Embedded
raster images (renders) can be offered the same way, or extracted in the
browser as Codex did for Tbilisi Acres on 2026-10-04.

Rules stay: a drawing becomes an apartment's own plan only when that number is
printed on it, the model proposes `printed_label` evidence and a broker
confirms; area matches stay examples. URL validation must accept exactly the
crop transformations this tool produces and nothing else.

Write a **one-page design note first** (`docs/handoff/codex-ai-chat-stage-2d-design.md`)
covering the mechanism, VIP access, Cloudinary usage per project (the account
is on the free plan: 25 credits/month, 0.84 used), how the model sees page
images without paying twice, and how cuts appear in the preview. Stop for
Claude's review before building Part B. Parts A and C can be built meanwhile.

## Part C: first-run fixes

1. **While working**: show what is happening, like claude.ai. A short list
   that fills in: "✓ ფასების სია წაკითხულია", "⟳ ბინების შემოწმება", the
   elapsed time, and "ჩვეულებრივ 1-3 წუთს გრძელდება". No step counters.
2. **Office rules** the assistant applies without asking (editable later in
   the panel; constants for now): area is the total area with balcony;
   "not available"/grey apartments on floors that are on sale are sold;
   handover is the turnkey date when two are given; payment terms are written
   in general terms when the developer's own figures disagree; when no
   district is known, the street is used. It still asks about real
   contradictions (an odd price, a missing floor).
3. **Cheaper reading**: PDF pages whose text layer carries the content go to
   the model as text; only pages that need sight (tables drawn as images,
   plans, photos) go as images. Measure the saving on the Cinema City files.
4. The reply repeated its questions twice; the blocked-publication list
   repeated an item. Show each once.
5. Plan filter chips on the public board appear in random order; order them
   by bedrooms/area, as the plan cards are.
6. The sitemap did not list Cinema City an hour after publication, although
   `/en/projects` did. Find out why and make publication reach the sitemap.

## How to prove it (free unless stated)

Mocked model for everything. For Part B, a free local check: the crop of
apartment 401 from page 1 of `C:\Users\admin\Desktop\Cinema City\Cinema City
Price List.pdf` and the Petite Studio photo from page 15 of the presentation,
shown as images in the report. build, lint, test; screenshots of the working
list and of a preview with type pictures. Name rule changes and the publish
command. Commit, do not push; Claude reviews first. The first paid run will be
the user editing Cinema City through the chat to add its pictures.
