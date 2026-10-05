# Stage 2 review report (2026-10-06)

`/admin/assistant` is linked as “ასისტენტი”. It has a 55/45 desktop chat and
review, phone tabs, file/page checklists, questions, edit diff, drawing-label
confirmation and one publication/apply button. The existing guide, board
editor and `/admin/ai-import` screen are unchanged. No paid call, live write,
real upload, rules deployment or push was performed. All SDK, identity,
Firestore and upload operations exercised by tests were mocked.

## Brain and evidence

`lib/assistant/` uses the official SDK with `claude-opus-5-5`, adaptive
thinking, explicit medium effort, streaming `finalMessage()` and
`maxRetries: 0`. Exactly the existing 12 `PROJECT_DRAFT_TOOLS` pass through
the stage 1 dispatcher/store. Read summaries omit units unless requested;
filtered rows are paginated at 50. The frozen Georgian reply contract covers
copy, uncertainty, untrusted evidence, video acknowledgement and forbidden
publication claims. Office answers are copied verbatim; tools cannot confirm
drawing labels or publish.

Browser preparation reuses the PDF/white-image/workbook reader. Parts stay
below the 4 MB route limit. Every sheet can be selected, with hidden/examples
unchecked initially. Dropped project images use the existing direct signed
Cloudinary uploader with the draft's public/VIP access before inspection.
Prepared PDF/image parts use Files API IDs, 24-hour expiry, signed owner
manifests and explicit deletion on publish/apply/close. Next-visit cleanup
removes the broker's files older than 24 hours and retries closed-conversation
cleanup failures. Failed deletions retain their manifests.

The approved manifest location was adjusted to
`assistantFiles/{uid}/parts/{partId}`: it survives draft deletion, and prepared
table text stays outside spending records. Originals, full SDK history,
thinking signatures and receipts remain in IndexedDB. Reload restores review
without resuming inference. A second device sees the authoritative proposal
and spending, with a plain explanation that chat/originals remain on the first
device. `PreparedSource` accepts dropped or server-prepared evidence through
the same staging path; stage 2b's Drive/web adapters are not built. No video
processing is present.

## Spending, interruption and confirmation

Default ceiling: **$4.00**, configurable on screen and through
`ASSISTANT_CONVERSATION_CEILING_USD`. Limit: 25 model calls per conversation,
sharing the old reader's 30/hour counter. Reservations use cache-read price
only for a matching prefix reported cached by the previous call less than
55 minutes ago; otherwise full input price. Default output is 16,000, 32,768
only for a table above 150 rows. Actual usage prices 1-hour cache writes at
$8/M separately from 5-minute writes at $5/M, with $0.20/M reads.

The ceiling is a pre-call guard using the approved cache assumption, not a
provider-enforced dollar cap: an unexpected cache miss can exceed a read-price
reservation. Actual usage is still charged in full and blocks subsequent
calls once headroom is exhausted. Unknown interrupted usage keeps its reserved
upper bound. Signed ledgers, monotonic rules, atomic version preconditions and
one-use claims prevent replay, reset and concurrent spending. No content is
stored in spending records and no paid request is retried automatically.

One model call per request, `maxDuration = 300` on the confirmed Pro project,
240-second SDK budget, 2-second progress. Completed responses and validated
tools are checkpointed before paid continuations. Tool work stops with time
left for settlement. Successful earlier proposals survive later refusals.

New confirmation calls the existing `publishProject` with an optional reviewed
draft, locked in the same browser transaction as project/board creation. The
guide's existing signature still works. Edit confirmation calls `applyEdit`
and locks the reviewed draft alongside the source project/board. Changed
versions refuse the write. Existing motion, loop and film remain unchanged.

## Rules and validation

Every new Firestore rule path:

- `assistantUsage/{uid}/conversations/{conversationId}`
- `assistantUsage/{uid}/claims/{claimId}`
- `assistantFiles/{uid}/parts/{partId}`

The existing `aiImportUsage/{uid}` hourly rule and published `projectDrafts`
rule are reused. No new index is required. These rules **must be published
after review before the new persistence/spending paths work**:

```sh
firebase deploy --only firestore:rules
```

This command was not run. Rules are checked structurally here, not against a
live Firebase deployment. The old structural test now checks distinct full
match paths, allowing separate subcollections under one owner collection.

Validation: `npm run build`, `npm run lint` and `npm test` passed (**416 tests,
29 assistant tests**). Local browser QA passed with mocked services.
`tests/assistant.test.ts` covers pricing/TTL boundaries, spending/turn/hourly
stops, concurrent claims, authenticated ownership, tool loops, Georgian replies,
truncation/interruption, compact rows, file refusal, cleanup, VIP access,
source adapters, sheet selection and confirmation conflicts.

Reproducible browser check (no app mock/auth bypass ships):

```sh
npm run start -- -p 3100
node --import ./tests/loader/register.mjs scripts/qa-assistant.mjs
```

Local screenshots: `artifacts/qa/assistant-new-1440.png`,
`assistant-edit-1440.png`, `assistant-edit-390.png`. Browser QA exercises
the compiled screen, reload without inference, new/edit confirmation, stale
new confirmation refusal and protected VIP upload. Screenshots/QA logs remain
local under the ignored `artifacts/` directory. First real paid use remains the
user's Cinema City conversation after Claude's review.
