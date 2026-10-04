import { verifyAdmin, bearerToken } from "@/lib/firebase/verify-admin";
import { claimAiCall } from "@/lib/firebase/ai-import-budget";
import { AI_BODY_BYTES, emptyUsage, parseAiExtraction, usageMicroUsd } from "@/lib/ai-import";
import { AI_MAX_PACKAGE_PARTS } from "@/lib/ai-import-plan";
import { authoriseCall, beginPackage, beginReconcileRun, beginRun, messageResult, nextRun, parsePart, quoteRequest, requestFor, sdkClient } from "@/lib/ai-import-server";

/** Each receipt survives independently. Heartbeats contain counts, never model text. */
export const runtime = "nodejs";
export const maxDuration = 300;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
async function boundedBody(request: Request) {
  if (Number(request.headers.get("content-length")) > AI_BODY_BYTES) throw new Error("ფაილის ნაწილი მეტისმეტად დიდია.");
  const reader = request.body?.getReader();
  if (!reader) throw new Error("ფაილი არ მიგვიღია.");
  const chunks: Uint8Array[] = []; let bytes = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; bytes += value.byteLength; if (bytes > AI_BODY_BYTES) { await reader.cancel(); throw new Error("ფაილის ნაწილი მეტისმეტად დიდია."); } chunks.push(value); }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
export async function POST(request: Request) {
  try {
    const admin = await verifyAdmin(request);
    if (!admin.ok) return json({ error: "წაკითხვა მხოლოდ ოფისის თანამშრომლისთვის არის ხელმისაწვდომი." }, admin.status);
    if (!process.env.ANTHROPIC_API_KEY) return json({ error: "წაკითხვის სერვისი ჯერ მზად არ არის." }, 503);
    const body = await boundedBody(request);
    if (body.action === "plan") return json(beginPackage(admin.uid, body.quotes, body.previous));
    if (body.action === "begin") {
      if (body.kind === "reconcile") {
        if (!Array.isArray(body.quotes) || body.quotes.length !== 1) throw new Error("შედარების ფასის დადასტურება არასწორია.");
        return json(beginReconcileRun(admin.uid, body.quotes[0], body.package, body.completed));
      }
      return json(beginRun(admin.uid, body.quotes, body.kind==="extract" ? "extract" : "combined"));
    }
    const kind = body.kind === "reconcile" ? "reconcile" : "extract";
    const payload = kind === "extract" ? parsePart(body.part) : (() => {
      if (!Array.isArray(body.files) || body.files.length > 100 || !body.files.every((f: { id: string; name: string }) => f && typeof f.id === "string" && typeof f.name === "string" && f.name.length <= 200) || !Array.isArray(body.extractions) || body.extractions.length > AI_MAX_PACKAGE_PARTS) throw new Error("წაკითხული ნაწილები არასწორია.");
      return { files: body.files, extractions: body.extractions.map((e: unknown) => parseAiExtraction(e, body.files)) };
    })();
    if (body.action === "quote") return json(await quoteRequest(admin.uid, payload, kind));
    if (body.action !== "read") return json({ error: "მოქმედება ვერ ამოვიცანით." }, 400);
    const { quote, run } = authoriseCall(admin.uid, payload, body.quote, body.run);
    await claimAiCall(admin.uid, bearerToken(request), quote, run);
    if(request.signal.aborted)return json({type:"result",error:"წაკითხვა შეწყდა დაწყებამდე.",usage:emptyUsage(),cost:0,run:body.run});
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (value: unknown) => { try { controller.enqueue(encoder.encode(JSON.stringify(value) + "\n")); } catch { /* A disconnected browser does not justify another paid call. */ } };
        send({ type: "progress", message: "ფაილი იკითხება..." });
        const started=Date.now(),liveUsage=emptyUsage();let lastHeartbeat=0;
        const heartbeat=()=>{lastHeartbeat=Date.now();send({type:"progress",elapsedMs:Date.now()-started,usage:liveUsage,cost:usageMicroUsd(liveUsage)});};
        let aborted = false;
        let timer:ReturnType<typeof setInterval>|undefined,abort=()=>{aborted=true;};
        try {
          const sdkStream = sdkClient().messages.stream(requestFor(payload, kind, quote.maxOutput));
          timer=setInterval(heartbeat,2000);
          abort = () => { aborted = true; sdkStream.abort(); };
          request.signal.addEventListener("abort", abort, { once: true });
          if(request.signal.aborted)abort();
          sdkStream.on("streamEvent", event => {
          const usage=event.type==="message_start" ? event.message.usage : event.type==="message_delta" ? event.usage : null;
          if(usage)for(const field of Object.keys(liveUsage) as (keyof typeof liveUsage)[]){const value=(usage as unknown as Record<string,unknown>)[field];if(typeof value==="number")liveUsage[field]=value;}
          if(Date.now()-lastHeartbeat>=1000)heartbeat();
          });
          const result = messageResult(await sdkStream.finalMessage(), quote.files,quote.expectedRows);
          send({ type: "result", ...result, run: nextRun(run, quote, result.cost) });
        } catch {
          // No usage may survive an interrupted upstream stream. Reserve the
          // full quote, disclose uncertainty, stop the run, never show $0.
          send({ type: "result", error: aborted ? "წაკითხვა შეწყდა." : "წაკითხვა შეწყდა. ხარჯის ზუსტი პასუხი ვერ მივიღეთ; თავიდან ავტომატურად არ გავიმეორებთ.", usage: emptyUsage(), cost: null, reserved: quote.reserve, run: nextRun(run, quote, quote.reserve) });
        } finally { clearInterval(timer); request.signal.removeEventListener("abort", abort); try { controller.close(); } catch { /* cancelled */ } }
      },
    });
    return new Response(stream, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
  } catch (error) {
    // SDK errors may contain request headers or developer material. Never log
    // them and never return raw messages from an upstream service.
    const safe = error instanceof Error && /^[\u10a0-\u10ff]/.test(error.message) ? error.message : "ფაილის წაკითხვა ვერ დაიწყო. შეამოწმეთ ფაილები და სცადეთ მოგვიანებით.";
    return json({ error: safe }, 400);
  }
}
