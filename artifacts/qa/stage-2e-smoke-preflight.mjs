import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { PDFDocument } from "pdf-lib";
import { requestFor, sdkModel, FILE_PART_TOKEN_ESTIMATE } from "../../lib/assistant/model.ts";
import { sourceBlocks } from "../../lib/assistant/files.ts";
import { hash, initialLedger, reservation } from "../../lib/assistant/budget.ts";

// The approved smoke has a TOTAL $0.20 ceiling, including the initial cut
// request. Count the real production request before uploading or inferring.
// A refusal here must not silently be converted to a cheaper fixture prompt,
// fewer tools, a smaller output allowance or a warmed prefix. No model call
// is made by this script, even when its free preflight would fit the budget.
const CAP = 200_000;
const name = "Cinema City Price List.pdf";
const original = await PDFDocument.load(readFileSync(`C:/Users/admin/Desktop/Cinema City/${name}`));
const pageOnly = await PDFDocument.create();
const [page] = await pageOnly.copyPages(original, [0]); pageOnly.addPage(page);
assert.equal(pageOnly.getPageCount(), 1);
const bytes = await pageOnly.save();
const source = { id: hash({ name, page: 1, digest: hash(Buffer.from(bytes).toString("base64")) }), partId: "smoke-page-1", name,
  origin: "drop", kind: "pdf", mediaType: "application/pdf", page: 1, rows: 15, pdfPage: true,
  fileId: "file_smoke_preflight_placeholder", hash: hash({ page: 1 }), createdAt: Date.now() };
const text = "ამ გვერდიდან ამოჭერით მხოლოდ 401, 402 და 403 ბინების ნახაზები. თითოეულზე მთელი ბინა, დაბეჭდილი ნომერი და მიმთითებელი ხაზი სრულად უნდა ჩანდეს. სხვა მონაცემები არ შეცვალოთ. ნომრები ოფისმა ცალკე უნდა დაადასტუროს.";
const request = requestFor([{ role: "user", content: [...sourceBlocks([source]), { type: "text", text }] }]);
assert.equal(request.messages.length, 1); assert.equal(request.max_tokens, 16_000);
const env = readFileSync(new URL("../../.env.local", import.meta.url), "utf8");
const client = new Anthropic({ apiKey: env.match(/^ANTHROPIC_API_KEY=(.*)$/m)[1].trim().replace(/^"|"$/g, ""), maxRetries: 0 });
const inputTokens = await sdkModel(client).count(request, AbortSignal.timeout(60000));
const quote = reservation(initialLedger(), request.messages, inputTokens, source.rows, Date.now());
const inputCost = quote.reserve - quote.maxOutput * 20;
const output = [
  "Approved smoke fixture: Cinema City Price List.pdf, page 1 alone; requested drawings 401, 402, 403; no other page or history.",
  `Real count_tokens accepted the unchanged production cutting request: ${request.tools.length} tools; adaptive thinking; medium effort; existing 1-hour cache directives.`,
  `Raw real input count: ${inputTokens - FILE_PART_TOKEN_ESTIMATE}; Files API allowance: 1 x ${FILE_PART_TOKEN_ESTIMATE}; reserved input tokens: ${inputTokens}.`,
  `Initial cutting request: buffered fresh input reservation $${(inputCost / 1e6).toFixed(6)}; ${quote.maxOutput} output tokens reserve $${(quote.maxOutput * 20 / 1e6).toFixed(6)}; maximum reservation $${(quote.reserve / 1e6).toFixed(6)}.`,
  `Total authorized cap: $${(CAP / 1e6).toFixed(2)}. Initial request alone ${quote.reserve > CAP ? "EXCEEDS" : "fits"} this cap, before the standalone picture check.`,
  "REFUSED before inference. The brief requires refusal when the estimate exceeds $0.20; no request shape or output limit was changed to make the smoke fit.",
  "Paid inference calls: 0; actual inference spending: $0.000000; usage: none (no generation); verdicts: none, check not started; Files API uploads: 0; Cloudinary uploads: 0.",
];
assert.ok(quote.reserve > CAP, "If the preflight changes to fit, prepare the whole two-call smoke; this script never starts inference.");
writeFileSync("artifacts/qa/stage-2e-smoke-preflight.txt", output.join("\n") + "\n");
console.log(output.join("\n"));
