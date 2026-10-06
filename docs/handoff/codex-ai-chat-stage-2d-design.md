# Stage 2d Part B design for review (2026-10-07)

**Recommendation: cut locally and upload only chosen pictures.** Keep the
original PDF in IndexedDB and render pages with PDF.js, as today. A proposed
`cut_page_picture` tool identifies an owner-staged page, a top-left box
`{x,y,width,height}` in fractions of its rotated, displayed page, and its
purpose: project photo, plan-type picture or apartment drawing. Validate finite
coordinates, positive size, bounds and page ownership. Render at up to 300 dpi
(bounded canvas memory), cut on a white canvas and send the resulting JPEG
through the existing broker-signed uploader. No image processing runs on the
server. Prefer an embedded raster when its position and orientation match the
requested region; otherwise the page renderer preserves vectors and labels.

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
describing an omitted label. Area matches remain examples. This adds one tool,
subject to this review.

**VIP and URLs.** Upload cuts with the proposal's access: `upload` for public,
`authenticated` for VIP. Existing broker preview and personal-link media routes
sign VIP delivery server-side; signed URLs never enter messages or stored
projects. Public/VIP switching still checks every referenced asset. Tighten the
current broad Cloudinary URL check to exact registered original-asset paths;
local cuts need no transformation exception. If Claude prefers page-backed cuts, accept only one
canonical integer `c_crop,g_north_west,x_X,y_Y,w_W,h_H` segment generated from
stored page dimensions, followed by its exact versioned owner asset path;
reject arbitrary transformations, signatures, query strings and foreign assets.
The VIP signer must parse this segment and sign the crop together with the
asset, rather than treating it as a public ID.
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

**Review gate.** Part B is design only. No crop tool, crop uploads, new media
manifest/rules or PDF-picture preview implementation is included in Parts A/C.
After approval, prove apartment 401 (price list page 1) and Petite Studio
(presentation page 15) with free local crops, then mocked completion/access
tests and desktop/phone screenshots before the user's first paid edit.
