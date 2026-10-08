# Assistant stage 2b: Google links become attachments

2026-10-08. Implemented after design approval, with mocks first and real Google/browser/host checks after the restricted key was supplied. No paid model calls or Git push. Build, lint and tests pass. **The real free tool-schema recheck was run but refused by Anthropic's account usage cap; schema acceptance is still pending.** Earlier stage 2e artifacts and unrelated working changes are preserved.

## Behaviour

Drive folder/file and Sheets links open a compact picker: names, types, sizes, root files plus one subfolder level, selected totals and progress. Deeper folders are listed with a separate-link instruction. Contracts start unchecked; videos and unsupported formats are disabled. Totals and Stop stay outside the scrolling file list. Partial downloads are discarded, full successes retained, and retries require an office action. Completed files still count toward the link's allowance on a manual retry.

The 89,708,766-byte Cinema City brochure stays listed and disabled with the plain 80 MiB line. Originals retain 80 MiB, workbooks 8 MiB and PDFs 100 pages; selections are limited to 160 MiB / 60 files. Unknown Sheet export sizes reserve 8 MiB.

Complete browser Files enter the existing addFiles -> prepareDroppedFile -> preparePackage path. Original bytes and optional link provenance stay in this browser's IndexedDB on send. Source links are never staged or model-bound. PDF text/rendering, workbook sheets, white-ground images, duplicate identity, staging, counting, spending, cuts/checks and publication retain their existing path. Downloading does not send a message. Consumed Google links are removed from model-bound text; an unresolved link reopens the picker before send. Other links retain the existing file/screenshot response.

## Server boundary and approved changes

The new Node route reuses verifyAdmin on every request, requires same-origin JSON, bounds metadata bodies, and uses signed owner/expiry/version-bound file and selection tickets. GOOGLE_DRIVE_API_KEY is server-only, Drive-restricted and documented in .env.example. Missing/invalid configuration shows the plain links-not-set-up line, with no keyless fallback. Browser network/JSON and upstream diagnostics map to plain Georgian.

URLs are constructed for fixed HTTPS Google hosts. Manual redirects validate exact host, protocol, credentials, port and private/reserved addresses, including DNS-resolved redirect addresses. DNS pinning is omitted as explicitly approved. Broker credentials never go upstream; API-key headers never follow redirects off www.googleapis.com. MIME/extensions, signatures, changed metadata, advertised/actual length, stream caps, cancellation and timeouts are checked. Only a 512-byte signature prefix is copied; original chunks stream with backpressure. No new storage, Firestore write, model tool or upload contract. No production content/key/ticket logging. AGENTS.md and the approved note record these choices.

## Required real checks, with outputs

### 1. Free tool schemas: provider refusal

Ran the exact free request from artifacts/qa/check-tool-schemas.mjs using a sibling copy with only output filenames changed, so the user's modified stage 2e evidence was not overwritten. The first real count_tokens request returned HTTP 400; no inference or Files API upload followed. It was not retried. Exact output:

~~~text
REFUSED 400 You have reached your specified API usage limits. You will regain access on 2026-11-01 at 00:00 UTC.
~~~

[Isolated check script](../../artifacts/qa/stage-2b-check-tool-schemas.mjs), [refusal output](../../artifacts/qa/stage-2b-tool-schema-check.txt). Schema acceptance must be rerun when the account permits this free call. This is a recorded blocker, not a passed check.

### 2. Rules and 3. Cloudinary

~~~text
Rules compile + exact-payload :test: not applicable; no new/changed Firestore write.
Cloudinary contract check: not applicable; no upload path changed.
~~~

The only added conversation field, sourceLinks, is browser-only. Existing image/cut upload calls and all server writers are unchanged.

### 4. Real Cinema City browser proof

The production-compiled screen called the exact HTTP adapter with real Google IO and the real restricted Drive key. Owner identity and downstream staging were isolated fixtures; no live Firestore write, Anthropic upload or inference occurred. Every ordinary turn was intercepted before inference. The adapter listed the public Cinema City folder and streamed both originals into browser Files, then the same compiled drop path prepared the Desktop copies. Browser IndexedDB originals were hashed too. The local ENG filename was set to its Drive metadata name; normalization removes only source IDs and generated PDF creation/modification timestamps, retaining page content, names, kinds, text, rows, page flags. Captured output:

~~~json
{
  "realGoogle": true,
  "exactHTTPHandler": true,
  "identityFixture": true,
  "downstreamStagingFixture": true,
  "liveWrites": 0,
  "paidCalls": 0,
  "files": [
    {
      "name": "Cinema City Price List.pdf",
      "bytes": 1742020,
      "hash": "589a7a4eb00c963cd3903533305756128e3380b73c53c750ff4f10d1de731f11",
      "preparedParts": 2,
      "sameBytesAndPreparedParts": true
    },
    {
      "name": "ENG. Cinema City.pdf",
      "bytes": 18788300,
      "hash": "489d53d7b8937e54d78ca3d93319d84b06ec8a3126d9d9103d1b75dc7b8d8ab9",
      "preparedParts": 21,
      "sameBytesAndPreparedParts": true
    }
  ],
  "listing": {
    "name": "CINEMA CITY BY NEXT",
    "files": 71,
    "folders": 12,
    "brochureBytes": 89708766,
    "brochureDisabled": true
  },
  "preparedPartCount": 23,
  "preparedPartsEqual": true,
  "normalization": "Source IDs and PDF creation/modification timestamps only; local ENG file named to match Drive metadata",
  "indexedDBOriginals": true,
  "localOnlyLinkProvenance": true,
  "publicSheetExport": true,
  "sheetRelists": 0,
  "missingLinkPlainRefusal": true,
  "linkRequests": 8,
  "downloads": 2,
  "googleRequests": 17,
  "blockedTurns": 2,
  "external": 0,
  "errors": [],
  "screenshots": [
    "assistant-2b-real-picker-1440.png",
    "assistant-2b-real-picker-390.png",
    "assistant-2b-real-progress-1440.png",
    "assistant-2b-real-progress-390.png",
    "assistant-2b-real-refusal-1440.png",
    "assistant-2b-real-refusal-390.png"
  ]
}
~~~

[Real browser harness](../../scripts/qa-assistant-links-real.mjs), [full output](../../artifacts/qa/stage-2b-real-browser-acceptance.txt), [listing without tickets](../../artifacts/qa/stage-2b-real-list.json), [normalized part hashes](../../artifacts/qa/stage-2b-real-parts.json).

The missing real Drive ID returned the exact sharing line:

~~~text
ბმული ვერ გაიხსნა. Google Drive-ში გაზიარება შეცვალეთ: „ბმულის მქონე ნებისმიერი პირი“.
~~~

Google's [official public quickstart Sheet](https://developers.google.com/workspace/sheets/api/quickstart/js) exported through the Drive-only key as XLSX and appeared as a prepared attachment through the existing workbook reader. The service export was 5,501 bytes with PK ZIP signature. Earlier sample exports were refused with the changed-file line. Metadata inspections also showed its version advancing while modifiedTime stayed unchanged. A matching regression is included in the same commit. The final browser proof used a fresh listing and succeeded without a retry.

### Vercel response-size proof

Deployed a temporary protected preview containing the same adapter and HTTP handler, the repository's TypeScript settings and a nonce-authenticated fixture owner. It contained no model, writes or upload code and used the project's existing Preview Drive variable. Actual streamed download output:

~~~text
Hosted response: 200 699 0.952180
Hosted response: 200 634 0.791049
Hosted response: 200 18788300 2.618342
~~~

~~~json
{
  "vercelPreview": true,
  "exactHTTPAdapter": true,
  "nonceAuthenticatedFixtureOwner": true,
  "productionDeployed": false,
  "paidCalls": 0,
  "bytes": 18788300,
  "aboveBufferedLimit": true,
  "sha256": "489d53d7b8937e54d78ca3d93319d84b06ec8a3126d9d9103d1b75dc7b8d8ab9",
  "sameLocalBytes": true,
  "firstByteSeconds": 2.618342,
  "httpStatus": 200,
  "preview": "https://adressrealty-o9m2sr5ej-erekle-bazanovis-projects.vercel.app"
}
~~~

The 18,788,300-byte response exceeds Vercel's buffered 4.5 MB ceiling and exactly matches the Desktop presentation. [Hosted result](../../artifacts/qa/stage-2b-hosted-stream.json), [raw output](../../artifacts/qa/stage-2b-hosted-output.txt). Both temporary previews (including the initial fixture build with mismatched compiler defaults) were deleted after the check; temporary tickets, nonce, copied source and downloaded test original were removed locally. [Cleanup output](../../artifacts/qa/stage-2b-vercel-cleanup.txt). Production was not deployed and Git was not pushed.

## Mocks, gates and visual review

Strict mocks exercise the exact auth/HTTP/stream boundary: parsing, setup/auth/origin/body caps, listing/pagination, owner/expiry/tamper/membership refusal, selection limits, redirects/private IPs, key isolation, MIME/signatures/length/version checks, 19 MB streams, XLSX and cancellation. Compiled browser mocks block all model, staging, write and external traffic. Captured gate summary:

~~~text
Mocked browser: exact HTTP handler and streamed progress; setup/private plain copy;
90 MB brochure disabled; 6 link requests; 2 downloads; 8 screenshots.
paidCalls: 0; external: 0; errors: []
npm run build: exit 0; TypeScript passed; 102 static pages.
[static-projects] 127 assets checked; no repo project names or slugs found.
npm run lint: exit 0; no findings.
tests (npm script's Node runner): tests 476; suites 99; pass 476; fail 0; skipped 0.
git diff --check: clean.
~~~

Existing unavailable read-only VIP-account and MODULE_TYPELESS_PACKAGE_JSON build notices remain; neither is a build failure. [Build](../../artifacts/qa/stage-2b-build-final.txt), [lint](../../artifacts/qa/stage-2b-lint-final.txt), [tests](../../artifacts/qa/stage-2b-test.txt), [mock browser output](../../artifacts/qa/stage-2b-mocked-browser-final.txt).

| Real screen | 1440 px | 390 px |
| --- | --- | --- |
| Picker, including oversized brochure | [desktop](../../artifacts/qa/assistant-2b-real-picker-1440.png) | [phone](../../artifacts/qa/assistant-2b-real-picker-390.png) |
| Progress | [desktop](../../artifacts/qa/assistant-2b-real-progress-1440.png) | [phone](../../artifacts/qa/assistant-2b-real-progress-390.png) |
| Missing-link sharing refusal | [desktop](../../artifacts/qa/assistant-2b-real-refusal-1440.png) | [phone](../../artifacts/qa/assistant-2b-real-refusal-390.png) |
| Missing setup (mock) | [desktop](../../artifacts/qa/assistant-2b-setup-1440.png) | [phone](../../artifacts/qa/assistant-2b-setup-390.png) |

Visually reviewed phone/desktop picker, progress and refusal. Controls remain visible; browser checks assert no horizontal overflow. Real progress is slowed only by the test server for reviewable screenshots. No QA route/auth bypass ships in the application.

No AGENTS.md locked rule was broken: DNS pinning was removed under the explicit approval and the current links paragraph was updated. Commit is limited to stage 2b code, tests, notes and review evidence. No paid model calls, production deployment or push. The sole outstanding acceptance item is the provider-refused free schema recheck.
