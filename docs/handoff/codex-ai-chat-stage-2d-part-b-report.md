# Stage 2d Part B: chosen PDF pictures (2026-10-07)

Built the approved browser-cut flow. The assistant has its original twelve
proposal tools plus `cut_page_picture`. The tool points to a visual PDF page
already shown in this conversation, a box in displayed-page fractions and a
photo, plan-type or drawing target. It pauses inference. The browser renders
the chosen region from its IndexedDB original, saves the JPEG locally, uploads
that JPEG and completes the pending result through a broker-authenticated
action. There is no second model image or automatic paid continuation.

Every side receives 4% of the whole displayed page as padding, clamped to its
edges. Rendering honours page rotation and uses a white background, up to
300 dpi, a 4096-pixel edge and 12-million-pixel canvas bound. Rendering the
region preserves printed labels and leader lines consistently; embedded-raster
extraction is not needed for this implementation. Only selected cuts are
uploaded, never full pages for public delivery.

## Free local evidence

The original PDFs were read locally from `C:/Users/admin/Desktop/Cinema City/`.
These are real source crops, with the production padding/geometry. The browser
QA also rendered these originals and captured the JPEG bodies at an intercepted
upload endpoint. No bytes went to Cloudinary or Anthropic.

**Apartment 401, Cinema City Price List.pdf, page 1.** The entire printed
`401 46.2 m²` label and leader line remain visible. The table lists 56.1 m²
total (46.5 suite + 9.6 balcony); the drawing's 46.2 is a source discrepancy,
not a substitute for the apartment's total area. The mocked proposal uses the
table's total, records the visible label verbatim, and leaves the apartment
number unassigned until the office confirms it. Padding retains some adjacent
page context.

![Apartment 401, with its printed label and leader line](../../artifacts/qa/assistant-2d-b-401.jpg)

**Petite Studio, Cinema City - Presentation - ENG.pdf, page 15.** This is the
top-left residence-type photo and its printed type heading. The padded cut
retains both without the neighbouring residence picture.

![Petite Studio, presentation page 15](../../artifacts/qa/assistant-2d-b-petite-studio.jpg)

[Geometry, rotation, dimensions and byte sizes](../../artifacts/qa/assistant-2d-b-crops.json).
The local proof command is:

```powershell
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./tests/loader/register.mjs scripts/prove-assistant-cuts.mjs
```

## Ownership, completion and cleanup

- Persistent limits are 40 accepted cuts per office turn, including tool
  continuations, and 200 per conversation. Reloads, skips and deletion do not
  reset them. Exhausting a cut limit leaves the proposal and conversation open.
- Requests require an owner-staged visual PDF page already present in sealed
  history. Foreign, unseen, text-only and ordinary dropped-image pages are
  refused. Sources prepared by another adapter use the same staging boundary.
- Cut manifests are sealed and bound to the proposal content/version. Usage,
  cut state and the private proposal lock commit atomically. Free completion
  preserves full thinking/signatures and changes only the pending tool result
  and its history seal; spending and call counts stay unchanged.
- A deterministic owner/conversation asset ID is tracked before signing its
  `overwrite:false`, JPEG upload. The server verifies the upload signature and
  builds the exact versioned original URL. Arbitrary transformations, signed
  delivery URLs, query strings and foreign/unregistered cut assets are refused.
- Public cuts use `upload`; VIP cuts use `authenticated`. VIP previews fetch
  through the existing protected broker endpoint. Signed delivery URLs do not
  enter stored proposals or messages.
- A rendered JPEG and its returned receipt are saved locally before completion.
  Reload offers explicit finish/skip controls. A lost upload response is checked
  against its known asset only on explicit completion; a lost free completion
  response is reconciled from the stored result. Neither triggers inference.
- A better picture is requested in chat and produces a new cut tool call.
  Replacing a drawing removes its old private drawing/flag and requires a fresh
  office number confirmation. Plan names, IDs and badges are preserved.
- Cleanup handles replaced/unused and unknown uploads on the next visit and
  publish/apply/delete/close paths. Failed deletions keep their manifests.
  Referenced proposal pictures remain while open. Actually published references
  survive conversation deletion, including a lost publication-marker response.
  Unknown uploads remain tracked through the signed ticket's one-hour validity
  and a five-minute in-flight margin, even after an initial deletion, so a late
  upload can be removed on the next visit. Cleanup checkpoints partial progress
  before the handler deadline and retains unfinished manifests.
  [Cloudinary signature validity](https://cloudinary.com/documentation/authentication_signatures).
  The reading-service file cleanup remains independent.

## Mocked verification and screenshots

`npm run build`, `npm run lint`, and `npm test` pass: **448 tests**. Sixteen new
cut tests cover geometry, bounds/rotation, ownership/sight, both limits and
continuations, exact URL/signature validation, stale/access-changed proposals,
explicit interruption recovery, separate number confirmation, replacement,
VIP access, failed/late-upload cleanup and published-asset/spending preservation. Existing
edit-motion and publication/conflict tests still pass.

The compiled browser check uses the real PDFs and actual browser rendering,
with injected model responses and intercepted identity, storage, uploads and
deletions. Preview facts and availability use a two-apartment mocked setup
(401 and 403); the screenshots prove the picture flow, not live Cinema City
content. It exercises four explicit mocked turns and four intercepted JPEG
uploads; the first two cuts need only one model call. A simulated completion
failure, reload and explicit finish reuse the saved receipt. A later better-cut
message creates a new tool call and deletes the replaced unused original.
VIP pictures use protected preview; deleting that unpublished conversation
removes its cut. Published references and spending survive deletion.

[Browser assertions](../../artifacts/qa/assistant-2d-b-browser-result.json).
There are twelve screenshots, at 1440×1000 and 390×844, with no browser errors
or horizontal overflow. The existing A/C browser regression also passes
(eighteen screenshots, nine mocked calls).

| State | Desktop | Phone |
| --- | --- | --- |
| Working list | [1440](../../artifacts/qa/assistant-2d-b-working-1440.png) | [390](../../artifacts/qa/assistant-2d-b-working-390.png) |
| Interrupted completion | [1440](../../artifacts/qa/assistant-2d-b-pending-1440.png) | [390](../../artifacts/qa/assistant-2d-b-pending-390.png) |
| Petite Studio type picture | [1440](../../artifacts/qa/assistant-2d-b-type-picture-1440.png) | [390](../../artifacts/qa/assistant-2d-b-type-picture-390.png) |
| 401 drawing and confirmation | [1440](../../artifacts/qa/assistant-2d-b-drawing-1440.png) | [390](../../artifacts/qa/assistant-2d-b-drawing-390.png) |
| Better cut, confirmation reset | [1440](../../artifacts/qa/assistant-2d-b-better-cut-1440.png) | [390](../../artifacts/qa/assistant-2d-b-better-cut-390.png) |
| VIP drawing | [1440](../../artifacts/qa/assistant-2d-b-vip-drawing-1440.png) | [390](../../artifacts/qa/assistant-2d-b-vip-drawing-390.png) |

![Working list, desktop](../../artifacts/qa/assistant-2d-b-working-1440.png)

![Type picture preview, phone](../../artifacts/qa/assistant-2d-b-type-picture-390.png)

The build's existing privileged-read fallback and Node module-type notices are
unchanged; the static-project scan passes. Review artifacts remain local under
the ignored `artifacts/` directory. No original PDFs or credentials are committed.

## Firestore rules and release

**New path:** `assistantCuts/{uid}/conversations/{conversationId}`. Owner-broker
reads/creates/updates only, capped counts, monotonic lifetime total and a sealed
manifest. Deletion is refused so cleanup receipts and limits survive proposal
deletion.

**Changed path:** `assistantFiles/{uid}/parts/{partId}`. Adds the optional
boolean `pdfPage` flag for PDF pages staged as an image or text. All existing
owner checks and sealed-manifest validation remain.

No index changes. Rules are only the local copy and must be published before
using this assistant version. After review, the publish command is:

```powershell
firebase deploy --only firestore:rules
```

`maxDuration` remains 300. AGENTS.md's current twelve-tool description was
updated for the user's approved thirteenth tool and the local-cut decisions.
Links/video handling remain outside this stage. This session made **zero paid
calls, zero live writes/uploads, no deployment and no push**. Commit locally;
Claude reviews these crops and screenshots before the user's first paid edit.
