# Assistant closing checkpoint, 2026-10-12

Read AGENTS.md, the original finish brief and Oct 10 progress first. The user
resumed from the interrupted final production checks. Their priority remains
assistant reliability for Emin and Gubi; Downtown is a test fixture, not a
request to add/publish it. Do not ask again for C403's area or PDF freshness.
No paid call or live data write without an explicit yes.

## Starting deployment verified

At the start of this resume HEAD/pushed checkpoint was `5705dcb`; application fix is
`73aa530`. No new application code was changed or deployed on this resume.
Production `dpl_jsivGN7swKs95D5HyhhEVWmHgUtY` is Ready:
https://adressrealty-cdi93z7nf-erekle-bazanovis-projects.vercel.app

The previously blocked final check was an automatic approval-review usage
failure, not a determination that the action was unsafe. On this resume the
ordinary authorized read checks completed successfully. No approval control
was bypassed or changed.

Public GET smoke: assistant/login/Cinema City 200; unauthenticated assistant
API 401 with the Georgian sign-in line. The returned 54 recent production
log records contain zero error/fatal or HTTP 5xx. Receipts:
`artifacts/qa/assistant-confirm-final-ready.txt`,
`assistant-confirm-final-production/smoke.json`,
`assistant-confirm-final-production-logs.jsonl`,
`assistant-confirm-final-production-log-summary.json`.

Prior application gates remain valid: build/lint/500 tests passed. The three
injected post-write failures passed locally. The real production screen plus
public Drive read passed the phone confirmation flow, with fixture identity,
model, staging and writers. These results do not prove a new real publication
or every possible model input. See the Oct 10 notes for detailed evidence.

## Prepared next experiment: full 85-row text coverage

New local driver: `artifacts/qa/downtown-text-coverage.mjs`. Default mode
forbids all network; paid mode requires `--paid-approved`. This is a new
experiment and must not reuse the earlier eight-page authorization.

Input is the existing full extracted PDF text in
`artifacts/downtown/price-text.txt`, using the production request, SDK,
turn runner, dispatcher and ordinary record validators. The proposal and
spending ledger are in memory/checkpoints on disk. It never uploads PDF
images, stages Files API objects, edits Firestore, publishes a project or
performs picture checks. Source text is sent to Anthropic only for the
separately approved reading (free counting is already authorized).

Test-specific instruction sets all source rows available only for this local
fixture, preserves printed floors/areas rather than the handoff's guesses,
asks about E-block contradictions, and requires named reasons for omitted
apartments. C403's printed 66.9 is the comparison value, not an office-confirmed
real area. Every proposed record is compared by block/number against the 85
source rows using `.raw`, never the oracle's unconfirmed `.expected` guesses.
Numeric mismatches, omitted/unexpected rows, plan names and office questions
are saved separately. This tests text reading and coverage, not drawings,
file staging, founder acceptance or publication.

The cap is $1.00 total, maximum two paid calls including continuations. Before
each call an official free count reserves full fresh input at $8/M with the
15% buffer plus all 16,000 output tokens at $20/M. A request that cannot fit
the remaining cap is refused. Unknown usage retains its complete reservation
and ends the run; no automatic retry/reset. An existing paid checkpoint
refuses a repeat. Source/request/oracle hashes bind paid mode to the prepared
free count, and the paid run still recounts each request before inference.

Free-only preparation completed:

- Dry run: 85 rows preserved, no numeric mismatches or unexpected apartments,
  two mocked calls, zero paid calls/uploads/live writes.
- Cap simulation: one mocked call; the next refused before inference.
- Unknown-response simulation: one mocked attempt; full reservation retained,
  no retry. This expected simulated error is not a production error.
- Actual free count: **27,363 input tokens**, first-call full allowance
  **$0.571744 (round up to $0.58)**. It is not the price of the whole turn.
- `node --check` passed. Count mode ended with exit 0 after replacing a forced
  process.exit that caused a Windows libuv shutdown assertion after the first
  successful count. No inference ran during that failure or its fixes.

Current official pricing was checked by a public documentation GET:
https://platform.claude.com/docs/en/about-claude/pricing
Opus 5.5 input $4/M, output $20/M, five-minute cache write $5/M, one-hour
write $8/M, read $0.20/M. It matches the production cost calculation.
Evidence: `artifacts/qa/assistant-pricing-current.{html,json}` and
`artifacts/qa/downtown-current/text-coverage-{dry-run,simulate-cap,simulate-unknown,count-only}/`.

## Permission granted and run started

Erekle explicitly answered yes to the prepared full-text 85-row experiment.
They report the founders added $20 and permit further productive testing up
to $2-3. Interpret that as **$3 total for this continuation**, not $3 per call.
Start with the already prepared $1/two-call experiment; additional spending
needs a concrete useful finding/verification, not repetitions to use the money.
No live data write or image upload is authorized by this spending approval.
The original three-call/$1.50 approval is exhausted. Its actual $0.405618
spending and receipts stay unchanged under `bounded-paid/`.

## Actual paid evidence and two closing fixes (Oct 12-13)

The continuation crossed midnight in Tbilisi. The shared $3 approval does not
reset at midnight. Every experiment below uses the official SDK and production
request/turn/dispatcher/record validators, with local proposals and spending
ledgers. Only extracted price-list text is transmitted. No PDF images, Files
API upload, Firestore write, publication or picture-check call is involved.

Completed immutable checkpoints under `artifacts/qa/downtown-current/`:

| Directory | Paid calls | Actual USD | Result |
| --- | ---: | ---: | --- |
| `text-coverage-paid-approved` | 2 | 0.390608 | All 85 source apartments; no missing/unexpected rows or numeric differences. Two-call cap stopped before the final reply. |
| `text-followup-paid-approved` | 1 | 0.088350 | Four plain Georgian questions retained; a conservative next-call allowance stopped further inference. |
| `text-finish-paid-approved` | 1 | 0.065588 | Final reply completed, but narrative miscounted A as 18 and C as 15 despite an exact board. |
| `text-rebind-paid-approved` | 1 | 0.325072 | Updated counts policy accepted old thinking history and read get_draft. Local test wrapper then refused its next allowance. |
| `text-rebind-final-paid-approved` | 1 | 0.054301 | Correct block counts, but Georgian prose was transliterated into Latin script. |
| `text-language-paid-approved` | 1 | 0.371040 | Updated language policy accepted the same old history and returned Georgian script with A17/B22/C16/E30, total 85. No rows changed. |

Completed total before the plain-office experiment: **7 calls, $1.294959**;
zero unresolved reservations. Earlier Oct 10 $0.405618 is a separate receipt,
not charged again. Never reset a paid checkpoint or replay one of these runs.

The source itself remains contradictory. E2xx/E3xx print floor 1; C403 prints
66.9 m2 while its picture/price suggest another area; C405/C501/C502 and B502
have conflicting room/type labels. Missing publication facts stay unanswered.
We compare against the oracle's `.raw` printed numbers, never `.expected`
inferences. Available statuses are an explicit local test instruction, not
proof of current developer availability. Do not ask Erekle for these project
facts again just to finish this assistant test, and do not publish Downtown.

Actual application changes:

- `dispatchDraftTool(set_units)` returns the ordinary validated whole-board
  summary after success, including retained apartments and every status. It
  omits row echoes. The system requires this summary, or get_draft, for totals.
- The system explicitly requires Georgian script. The existing free office
  copy guard measures prose separately from table labels and known project,
  developer, source-file and plan names. A predominantly Latin transliteration
  is replaced with the existing Georgian fallback without a paid repair.
  This is a heuristic, not a guarantee against every possible language error.
- Regression tests cover exact A/C counts, merge retention, every status,
  refused mutations and Latin prose with Georgian table headings, while
  preserving legitimate English source names/labels.

No new tool schema, collection, rule or index. The ordinary 14 real tool
schemas were accepted by free count_tokens with the latest prompt: 9,211
input tokens. The unrelated picture-check payload was not resent, because
this change does not affect it and the user authorized text testing only.
The first schema-count escalation was automatically rejected as a private
prompt/schema export. The same scoped count was accepted after establishing
the explicit finish brief's schema-count authorization; no bypass occurred.
Receipt: `artifacts/qa/assistant-counts-schema-check.json`.

Latest application gates all passed: **502 tests, 99 suites, no failures or
skips; lint; production build; static scan of 127 assets**. Build initially
could not fetch the existing Google fonts in the sandbox; the authorized
network-enabled build passed. Fonts and palette were not changed.
Receipts: `artifacts/qa/assistant-counts-language-{tests,lint,build}.txt`.

The rebuilt local screen passed at 1440 and 390 px, including phone confirm
and an injected failure after the simulated publication had succeeded. The
success acknowledgement survived reload. The test covers new/edit, free
answers seen by the next reading, open picture questions, delete, expired
sources, ceiling and VIP paths. Identity/model/staging/writers are fixtures:
zero paid calls and live writes. Evidence:
`artifacts/qa/assistant-counts-language-local/founder-final-browser-result.json`
and screenshots in that directory. This is not proof of a new real write.

## Plain office wording: completed, do not restart

One fresh local proposal uses only: "Downtown-ის ახალი პროექტის შეთავაზება
მოამზადე ამ ფასების სიიდან. სიაში ყველა ბინა თავისუფალია." No 85-row hint or
special floor/area instructions are supplied. Driver:
`artifacts/qa/downtown-office-text.mjs`; execution session 89254 completed.
This part is capped at $1.20 and four paid calls; combined worst-case spending
with the completed phases is $2.494959, below the user's $3 approval.
Actual result: **four calls, $0.602932**, ordinary final reply completed in
Georgian script. All 85 apartments match printed floor/area/total-price fields,
with A17/B22/C16/E30; zero missing/unexpected apartments or plan-label
differences. Eight office questions preserve location/developer, E floors,
C403 area, room/type contradictions, handover/status, infrastructure/payment
and full-project coverage uncertainty. No publication facts were silently
filled. The system-derived editable market-rate suggestion is acknowledged
as a suggestion, not represented as a printed source price. This remains a
text-only reading test; extracted dimension labels can suggest a conflict but
do not prove a visually verified drawing. No picture was proposed or uploaded.

Combined actual total: **11 paid calls, $1.897891 of the $3 approval**.
Every billed usage is known; no pending claims or reserved unknown amounts.
No further paid check is planned. Offline assertions verify receipts, the
shared total, exact source fields/counts and completed Georgian reply:
`artifacts/qa/downtown-closing-audit.mjs` and
`artifacts/qa/downtown-current/closing-paid-audit.json`.

The prepared free count was 26,945 input tokens, first full allowance $0.567896.
Request/source/oracle hashes bind inference to this count. Each next request
is recounted before inference, and unknown usage holds its full allowance.

Do not rerun `--paid-approved`, reset its checkpoint or infer a zero cost from
a lost response. Read `office-text-paid-approved/checkpoint.json`, events and
comparison first. The local guard strips transport cache_control markers
before invoking production reservation on history, and stores the quote from
before ledger claim. These fixes are in ignored experiment scripts only;
the production reservation already receives raw history correctly.

## Production verification completed

Application commit `10282d4059b5e9a2f748145ed3cf49ab15994799` was pushed to main.
Deployment `dpl_BxVv7nJpvE5MdNhzKac1s6dfX7jE` is Ready and owns
adressrealty.com:
https://adressrealty-47x6jyq08-erekle-bazanovis-projects.vercel.app
Receipt: `artifacts/qa/assistant-counts-language-ready-cli.txt`.

Fresh public GETs: assistant/login/Cinema City 200, unauthenticated assistant
API 401 with the Georgian sign-in line. The compiled production screen also
passed the same 1440/390 px fixture test, including the phone confirmation and
post-write complete failure, retained acknowledgement after reload, free
answers, source expiry, ceiling, delete and VIP safeguards. Model/auth/staging
and writers remain intercepted; no paid call or live write reached production.
Receipts: `artifacts/qa/assistant-counts-language-production/smoke.json`,
`founder-final-browser-result.json` and screenshots in the same directory.

The bounded latest 100 production log records contain zero error/fatal entries
and zero HTTP 5xx:
`artifacts/qa/assistant-counts-language-production-log-summary.json`.
Public 200/401 checks and intercepted browser flows do not prove a new real
authenticated streamed assistant turn or real publication. The local paid SDK
tests prove real service acceptance/read quality and old-thinking continuation.

Only this final documentation checkpoint is changed after the application
deployment. Its push may create an identical-code production deployment; the
final Ready/smoke/log receipts and Git state are saved in
`artifacts/qa/assistant-counts-language-final-checkpoint.json`. Read that before
repeating deployments or checks. Firestore rules/indexes were unchanged and
were not deployed. No further paid check is planned.

## Remaining acceptance

Do not spend the unused budget merely to repeat successful tests.
The genuine final founder acceptance is a person completing their own real
add/edit and verifying it on the site; that is not proved by local paid reading
or intercepted browser writers. It requires a separate explicit live-write yes.
Further billing/account changes and messages to founders remain unauthorized.
