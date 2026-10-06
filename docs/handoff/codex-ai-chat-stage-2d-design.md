# Stage 2d Part B approved design (2026-10-07)

**Recommendation: cut locally and upload only chosen pictures.** Keep the
original PDF in IndexedDB and render pages with PDF.js, as today. A proposed
`cut_page_picture` tool identifies an owner-staged page, a top-left box
`{x,y,width,height}` in fractions of its rotated, displayed page, and its
purpose: project photo, plan-type picture or apartment drawing. Validate finite
coordinates, positive size, bounds and page ownership. Pad each side by 4% of
the displayed page, clamped to its edges. Enforce 40 cuts per office turn
(including continuations) and 200 per conversation, with persistent counts.
Render at up to 300 dpi
(bounded canvas memory), cut on a white canvas and send the resulting JPEG
through the existing broker-signed uploader. No image processing runs on the
server. Render the region directly to preserve vectors, printed labels and
orientation, with a 12-million-pixel / 4096-edge canvas cap.

I challenge uploading every full page as public `upload`: it makes the entire
price list deliverable, even if only a small drawing is published. Cropping
URLs does not hide the source page. It also requires retaining every referenced
page indefinitely. Cloudinary crops are useful, but produce stored derivatives
and consume transformation credits, so they are not literally extra-storage-free.
[Cloudinary credit accounting](https://cloudinary.com/documentation/developer_onboarding_faq_credits).

**Tool completion and evidence.** The server checkpoints an owner/version-bound
crop request; the browser completes it after the model response, without another
model read. Store the rendered crop locally before upload, then register the
returned asset and complete the pending tool result through a broker-authenticated
endpoint. Only server-validated uploaded assets can enter the proposal through
the existing photo/plan/drawing functions. Reload shows unfinished requests and
offers explicit completion, with no inference retry. Numbered drawings require
`printed_label` evidence plus the existing separate broker confirmation. The
cut must retain the printed number and its leader line, not just metadata
describing an omitted label. Area matches remain examples. This adds the
approved thirteenth assistant tool; the twelve proposal tools stay independent.

**VIP and URLs.** Upload cuts with the proposal's access: `upload` for public,
`authenticated` for VIP. Existing broker preview and personal-link media routes
sign VIP delivery server-side; signed URLs never enter messages or stored
projects. Public/VIP switching still checks every referenced asset. Tighten the
current broad Cloudinary URL check to exact registered original-asset paths;
local cuts need no transformation exception. Reject arbitrary transformations,
signatures, query strings and foreign cut assets. Record the deterministic
original before returning its non-overwriting upload ticket. Validate the
response signature and build its exact versioned original URL server-side.
Unknown uploads remain eligible for owner-scoped cleanup.
[Authenticated originals and derivatives](https://cloudinary.com/documentation/control_access_to_media).

**Model input and preview.** Stage each page once: text for content-complete text
pages, visual evidence for plans/photos/scans. A visual page already seen by the
model supplies crop coordinates; the high-resolution local render is never sent
as a second model image. A text-only page cannot yield a sight-based cut until
the office explicitly includes its visual version in a later turn. Keep original
page numbers and consistent orientation. Crops appear immediately in the public
card-style preview and folded plan/drawing/photo sections, labelled with file,
page and purpose. Pending drawing-number confirmation stays visible. Office can
remove or request a better cut in chat. No automatic additional paid call.

**Free-plan budget, illustrative per project.** The brief reports 25 monthly
credits and 0.84 used; no live account check was made. Assuming 40 selected JPEG
cuts averaging 0.4 MB, 120 first-delivery derivatives averaging 0.1 MB and
10,000 deliveries averaging 0.15 MB: storage about 0.028 GB, transformations
0.120 credits and bandwidth 1.5 GB, approximately **1.65 credits**. Traffic,
formats and retained backups change this, so it is a planning estimate. Full-page
alternative: 60 pages at 1 MB add about 0.060 storage credits before crops.
Unused uploaded cuts should be tracked for deletion; published cuts survive
conversation deletion. Existing reading-service cleanup remains independent.
[Credit units and rolling usage](https://cloudinary.com/documentation/billing_and_plans).

**Approval and proof.** The user approved local cuts and the padding/cap/cleanup
additions. A better cut requires another office message and a new tool call,
never an automatic retry. Part B implementation, the free 401 / Petite Studio
crops, mocked tests and desktop/phone screenshots are recorded in
`codex-ai-chat-stage-2d-part-b-report.md`. No paid calls, live writes or uploads
are part of this implementation session.
