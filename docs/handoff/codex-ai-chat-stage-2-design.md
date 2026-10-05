# Stage 2 design for review

2026-10-06. Approved by the user with the changes below. This stage includes
the screen, superseding the original three-stage schedule. Build and review
use mocked services only; no paid call before the user's Cinema City chat.

## 1. Files: prepare locally, stage once

Reuse `lib/ai-import-prepare.ts`: split PDFs into pages, preserve selectable
text, render oversized pages on white, and read Excel/CSV locally into text
tables with source coordinates. Its **2,600,000-byte binary limit** becomes
about **3.47 MB base64**; cap the complete request at **4,000,000 bytes**, below
Vercel's **4.5 MB**. Never send a 20 MB original in one request. Reject unreadable
pages/illegible reductions by name rather than discard them. [Vercel limits](https://vercel.com/docs/functions/limitations)

An authenticated route forwards each prepared PDF/image part to the official
SDK's Files API: approximately **33 staging requests** for 32 pages plus a
screenshot. Later requests use document/image `file_id` references. Workbook
chunks stay below **180,000 characters** as text. File IDs reduce transport,
not billed tokens. Operations are free; inference costs remain. Set **24-hour
expiration**, delete every staged file on publish/apply/closure, plus the
broker's own files older than 24 hours on the next visit. Expiration does not guarantee
immediate underlying deletion. [Files API](https://platform.claude.com/docs/en/build-with-claude/files)

Originals stay in IndexedDB. An owner-only
`assistantFiles/{uid}/parts/{partId}` manifest binds IDs to hashes/pages;
reject arbitrary client IDs. No binaries persist in Firestore/Vercel. Prepared
evidence is temporarily retained by Anthropic. The office sees one plain line:
files stay at the reading service only while the conversation is open.
Expired parts require restaging. Manifests survive a deleted draft for cleanup;
prepared table text is separate from spending records.

Project photos/drawings use existing direct signed Cloudinary uploads before
inspection: public `upload`, VIP `authenticated`. Claude sees prepared image
bytes mapped to those URLs, never VIP signed delivery URLs. Evidence-only
screenshots need no Cloudinary upload. No model tool uploads or publishes.

## 2. History and spending

Reuse `lib/ai-import-storage.ts`'s pattern in a separate IndexedDB assistant
store keyed by broker/conversation. Preserve originals, exact SDK messages
(including thinking signatures), tool results and receipts after each response
and tool batch. `projectDrafts` holds authoritative proposed content and its
updateTime lock; history stays outside its **1 MiB** document.

Reload restores local history, refreshes draft/spending, and never resumes an
interrupted paid request. Another device sees the owner's draft/diff, not chat
or originals; explain this and require explicit approval for a new conversation
with reattached files. Same-conversation spending survives device changes.

Reuse `aiImportUsage`'s **30 calls/hour** and one-use claim pattern. Add
owner-only `assistantUsage/{uid}/conversations/{id}` for ceiling, spent,
reservations, call count and hashes, with one-use `claims`. **No developer
content in spending records.** Use broker credentials throughout. New paths need
`firebase deploy --only firestore:rules` before use; nothing is deployed now.

## 3. Cinema City: estimated cost, not a measured quote

Use `claude-opus-5-5`, adaptive thinking, explicit medium effort, auto tool
choice, streaming `finalMessage()` and **maxRetries: 0**. Freeze the 12 tools
and system prompt; append messages without rewriting earlier evidence/history.
Use **1-hour cache_control** at system, initial evidence and recent history
boundaries, within **4 breakpoints**. Schema/effort changes invalidate reuse.
Rates/million: input **$4**, output **$20**, reads **$0.20**, 5-minute writes
**$5**, 1-hour writes **$8**. `usageMicroUsd` now tracks both write buckets.
No paid warming. [Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)

Assume 32 PDF pages at **3,000 total text/vision tokens/page**, screenshot
**2,000**, tools/instructions **6,000**: **104,000 initial tokens**. This is
a planning assumption; PDFs bill text plus page images. [PDF processing](https://platform.claude.com/docs/en/build-with-claude/pdf-support)
Ten office exchanges may require **20 model calls** including tool continuations.

| Cumulative assumption | Calculation | Cost |
| --- | --- | ---: |
| Initial prefix + growing cached history | 154,000 x $8 / million | $1.232 |
| Reused prefixes | 2,450,000 x $0.20 / million | $0.490 |
| Uncached tail | 10,000 x $4 / million | $0.040 |
| Replies/thinking/tool arguments | 30,000 x $20 / million | $0.600 |
| **Conversation estimate** | | **$2.362** |

First call approximately **$0.86**; later calls **$0.06-$0.10**. Without cache
reuse: about **$11**. With **160,000 initial tokens**, this scenario reaches
**$3.02**, inside the approved **$4.00** default ceiling.

After review, count the actual request before the user's Cinema City call.
Default ceiling **$4.00**, configurable, limit **25 model calls/conversation**.
Reserve a matching prefix at cache-read price when the previous call reported
a write/read less than **55 minutes** ago; otherwise at full input price.
Add **15% margin** to new/full-price input, plus **16,000 output tokens**,
**32,768 only for a table above 150 rows**. Use remaining output headroom
before stopping. Reservations must not cut a conversation short by repeatedly
pricing its recent cached evidence as a miss. Charge actual usage; interrupted
unknown usage retains its reservation, never $0. No automatic retry.

## 4. Time and progress

Use Node routes with **maxDuration 300s**, matching the existing reader.
The user confirmed Vercel **Pro**. Keep **300s**; streaming does not extend the
deadline. [Vercel duration](https://vercel.com/docs/functions/limitations#max-duration)

One model call per request: **240s upstream budget + 60s** for authentication,
settlement/checkpoints. Georgian progress and elapsed time every **2s**.
Execute only complete validated tool calls in order, saving the response and
results before any paid continuation. Several requests can span minutes;
timeouts/disconnects stop with completed work retained. No background paid
restart or resume on reload.

## 5. Screen and confirmation

At **1440px**: **55% chat / 45% review**, independently scrolling. Chat has
file drop, attachment/page checklist and Georgian replies. Review has facts/diff,
counts by block/status/plan, media, open questions and problems. Tool summaries
omit units by default; requested filtered rows use **50-row pages**.

At **390px**: full-width “ჩატი” / “პროექტი” tabs with question badges.
Keep progress and actual/reserved spending visible, e.g.
“დახარჯულია $0.86 / $4.00”. Retain existing palette/typefaces.

One button: “საიტზე განთავსება” for new, “ცვლილებების დადასტურება” for edits.
Unanswered questions, unconfirmed drawing numbers and publication problems
block it. Recheck draft version; call existing `publishProject` or `applyEdit`.
Conflicts require fresh review. Brokers confirm printed drawing labels; motion
stays unchanged. The model cannot trigger confirmation.

After approval: mocked SDK/storage/network tests, build/lint/test and 1440px
screenshots first. No paid build-time tests; first paid use is the user's
Cinema City chat after review. Stage 2b will add selected public Drive files and
model-read web pages, requesting a screenshot for JavaScript pages. Both use
the same prepared-source staging boundary. No links or video processing now.
