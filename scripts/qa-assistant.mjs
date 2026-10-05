import { chromium } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import sharp from "sharp";
import { createProjectDraft, startEdit, draftToPublishable } from "../lib/project-draft.ts";
import { dispatchDraftTool } from "../lib/project-draft-tools.ts";
import { parseProjectDoc } from "../lib/projects.ts";
import { initialLedger } from "../lib/assistant/budget.ts";
import { runTurn } from "../lib/assistant/turn.ts";

/** Actual compiled screen, injected SDK and intercepted identity/writers.
 * No app QA mode/auth bypass ships. Non-local browser requests are fulfilled
 * here; the Node model has no SDK/network dependency. Start on port 3100:
 * node --import ./tests/loader/register.mjs scripts/qa-assistant.mjs
 */
const base = "http://127.0.0.1:3100", output = "artifacts/qa", uid = "qa-broker";
await mkdir(output, { recursive: true });
const env = await readFile(".env.local", "utf8");
const publicKey = env.match(/^NEXT_PUBLIC_FIREBASE_API_KEY\s*=\s*["']?([^\r\n"']+)/m)?.[1];
assert.ok(publicKey, "Public Firebase config required by the existing auth gate");
const fixture = JSON.parse(await readFile("tests/fixtures/project-drafts/tbilisi-acres.json", "utf8"));
const { decodeFields } = await import("../lib/firebase/projects-read.ts");
const project = parseProjectDoc("tbilisi-acres", decodeFields(fixture.projects.fields));
const units = decodeFields(fixture.availability.fields).units;
const snapshot = { project, units, fileName: "mock.csv", projectUpdateTime: fixture.projects.updateTime, boardUpdateTime: fixture.availability.updateTime };
let stored, ledger, sources = [], version = 0, apiTurns = 0, projectWrites = 0, stageRequests = 0, staleConfirm = false;
const uploadAccess = [];
const calls = [], replies = [], errors = [], timestamp = () => new Date().toISOString();
const tool = (name, input, id) => ({ type: "tool_use", id, name, input, caller: { type: "direct" } });
const usage = { input_tokens: 100, output_tokens: 200, cache_creation_input_tokens: 10000, cache_read_input_tokens: 0, cache_creation: { ephemeral_1h_input_tokens: 10000, ephemeral_5m_input_tokens: 0 }, service_tier: "standard", inference_geo: null, output_tokens_details: null, server_tool_use: null };
const result = (content, stop_reason) => ({ id: "msg_qa", role: "assistant", type: "message", model: "claude-opus-5-5", content, stop_reason, stop_sequence: null, usage, container: null, stop_details: null, diagnostics: null });
const textReply = text => result([{ type: "text", text, citations: null }], "end_turn");
const question = "ჩაბარების კვარტალი დასაზუსტებელია. 2030 წლის მეოთხე კვარტალია?";
const store = {
  drafts: {
    getOwn: async () => structuredClone(stored),
    apply: async (_id, expected, toolCalls) => {
      assert.equal(expected, stored.updateTime);
      const outcome = await dispatchDraftTool(stored.draft, toolCalls[0], { getProject: async () => snapshot, listProjects: async () => [snapshot] });
      if (outcome.result.ok) stored = { draft: outcome.draft, updateTime: `version-${++version}` };
      return { ...stored, results: [outcome.result] };
    },
  },
  ownSources: async () => sources,
  getLedger: async () => ({ value: structuredClone(ledger), updateTime: "ledger-version" }),
  claim: async (_id, old, _version, nonce, reserve) => { ledger = { ...old, calls: old.calls + 1, reserved: old.reserved + reserve, pending: nonce, pendingAt: Date.now() }; return { value: structuredClone(ledger), updateTime: "claimed" }; },
  putLedger: async (_id, value) => { ledger = value; return { value: structuredClone(ledger), updateTime: "settled" }; },
};
const model = { count: async () => 10200, final: async () => { assert.ok(replies.length, "A mocked reply is required; no paid API"); return replies.shift(); } };
const browser = await chromium.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1080 }, reducedMotion: "reduce" });
const mockPhoto = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="white"/><text x="25" y="90" font-size="18">Mock project photo</text></svg>';
await context.route("**/*", async route => {
  const request = route.request(), url = new URL(request.url());
  const json = value => route.fulfill({ contentType: "application/json", body: JSON.stringify(value) });
  if (url.origin === base && url.pathname === "/api/admin/assistant") {
    const body = request.method() === "POST" ? request.postDataJSON() : null;
    calls.push(body?.action ?? "get");
    if (!body) return json(url.searchParams.has("id") ? { stored, ledger, sources } : { drafts: stored ? [stored] : [], defaultCeiling: 4 });
    if (body.action === "cleanup") return json({ removed: [], failed: [] });
    if (body.action === "create") {
      const draft = createProjectDraft({ id: "qa-conversation", ownerUid: uid, slug: body.slug, visibility: body.visibility, now: timestamp() });
      stored = { draft: body.kind === "edit" ? startEdit(draft, snapshot).draft : draft, updateTime: `version-${++version}` };
      ledger = initialLedger(body.ceiling); sources = [];
      return json({ stored, ledger });
    }
    if (body.action === "stage") {
      stageRequests++; const { data, ...metadata } = body.source;
      const source = { ...metadata, id: String(stageRequests).padStart(64, "0"), partId: metadata.id, fileId: metadata.kind === "text" ? null : "file_mock", text: metadata.kind === "text" ? data : undefined, hash: "0".repeat(64), createdAt: Date.now() };
      sources.push(source); return json({ source });
    }
    if (body.action === "turn") {
      apiTurns++; const { action, ...payload } = body; void action;
      const events = []; await runTurn(payload, store, model, e => { events.push(e); }, AbortSignal.timeout(10000));
      return route.fulfill({ contentType: "application/x-ndjson", body: events.map(e => JSON.stringify(e) + "\n").join("") });
    }
    if (body.action === "prepare_confirm") {
      assert.equal(body.updateTime, stored.updateTime); const prepared = draftToPublishable(stored.draft); assert.equal(prepared.problems.length, 0);
      const checked = { stored: structuredClone(stored), prepared };
      if (staleConfirm) { stored = { ...stored, draft: { ...stored.draft, project: { ...stored.draft.project, name: "Changed after review" } } }; staleConfirm = false; }
      return json(checked);
    }
    if (["complete", "close", "confirm_edit"].includes(body.action)) {
      if (body.action === "confirm_edit") { assert.equal(body.updateTime, stored.updateTime); projectWrites++; }
      ledger.closed = true; const removed = sources.map(s => s.id); sources = []; return json({ closed: true, applied: true, removed, failed: [] });
    }
    if (body.action === "limit") { ledger.ceiling = Math.round(body.ceiling * 1_000_000); return json({ ledger }); }
    throw new Error(`Unexpected mock action ${body.action}`);
  }
  if (url.origin === base && url.pathname === "/api/admin/drafts") return json({ results: [{ projects: [{ slug: "tbilisi-acres", name: "Tbilisi Acres" }] }] });
  if (url.origin === base && url.pathname === "/api/revalidate") return json({ ok: true });
  if (url.origin === base && url.pathname === "/api/cloudinary/sign") {
    const access = request.postDataJSON().vip ? "authenticated" : "upload"; uploadAccess.push(access);
    return json({ ok: true, ticket: { cloudName: "test", apiKey: "mock", timestamp: 123, signature: "mock", folder: "mock", deliveryType: access } });
  }
  if (url.origin === base && url.pathname === "/api/cloudinary/preview") return route.fulfill({ contentType: "image/svg+xml", body: mockPhoto });
  if (url.origin === base && url.pathname.startsWith("/api/") && url.pathname !== "/api/pdf-worker") throw new Error(`Unmocked local API ${url.pathname}`);
  if (url.origin === base) return route.continue();
  if (url.hostname === "identitytoolkit.googleapis.com") return json({ users: [{ localId: uid, email: "qa@example.test", emailVerified: true, providerUserInfo: [{ providerId: "password", rawId: "qa@example.test", email: "qa@example.test" }] }] });
  if (url.hostname === "firestore.googleapis.com") {
    const body = request.postDataJSON();
    if (url.pathname.endsWith(":batchGet")) {
      const { encodeFields } = await import("../lib/firebase/project-drafts.ts");
      return json(body.documents.map(name => {
        if (!name.includes("/projectDrafts/")) return { missing: name, readTime: timestamp() };
        const fields = encodeFields(stored.draft); fields.createdAt = { timestampValue: stored.draft.createdAt }; fields.updatedAt = { timestampValue: stored.draft.updatedAt };
        return { found: { name, fields, createTime: stored.draft.createdAt, updateTime: stored.draft.updatedAt }, readTime: timestamp() };
      }));
    }
    if (url.pathname.endsWith(":commit")) { projectWrites++; return json({ commitTime: timestamp(), writeResults: body.writes.map(() => ({ updateTime: timestamp() })) }); }
    return json({ fields: {} });
  }
  if (url.hostname === "res.cloudinary.com") return route.fulfill({ contentType: "image/svg+xml", body: mockPhoto });
  if (url.hostname === "api.cloudinary.com") return json({ secure_url: `https://res.cloudinary.com/test/image/${uploadAccess.at(-1)}/v1/mock.jpg`, width: 1, height: 1 });
  throw new Error(`Non-local network blocked: ${url.hostname}`);
});
const page = await context.newPage(); page.setDefaultTimeout(10_000); page.on("pageerror", e => errors.push(e.message));
try {
  await page.goto(base + "/admin/login");
  await page.evaluate(async ({ publicKey, uid }) => {
    const jwt = btoa(JSON.stringify({ alg: "none" })) + "." + btoa(JSON.stringify({ sub: uid, user_id: uid, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 })) + ".mock";
    await new Promise((resolve, reject) => {
      const request = indexedDB.open("firebaseLocalStorageDb", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("firebaseLocalStorage", { keyPath: "fbase_key" });
      request.onsuccess = () => {
        const db = request.result, tx = db.transaction("firebaseLocalStorage", "readwrite");
        tx.objectStore("firebaseLocalStorage").put({ fbase_key: `firebase:authUser:${publicKey}:address-realty`, value: { uid, email: "qa@example.test", emailVerified: true, isAnonymous: false, displayName: "QA Broker", providerData: [{ providerId: "password", uid: "qa@example.test", displayName: "QA Broker", email: "qa@example.test", phoneNumber: null, photoURL: null }], stsTokenManager: { refreshToken: "mock-refresh", accessToken: jwt, expirationTime: Date.now() + 3600000 }, createdAt: String(Date.now()), lastLoginAt: String(Date.now()), apiKey: publicKey, appName: "address-realty" } });
        tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => reject(new Error("Mock identity failed"));
      };
    });
  }, { publicKey, uid });
  await page.goto(base + "/admin/assistant"); await page.getByRole("heading", { name: "ასისტენტი", exact: true }).waitFor();
  await page.getByLabel("ბმულის ბოლო ნაწილი", { exact: true }).fill("cinema-city"); await page.getByRole("button", { name: "საუბრის დაწყება" }).click();
  await page.getByLabel("შეტყობინება", { exact: true }).waitFor();
  await page.locator('input[type="file"]').setInputFiles({ name: "Mock prices.csv", mimeType: "text/csv", buffer: Buffer.from("number,area,price\n07,55,110000\n08,60,120000\n") });
  await page.getByText("Mock prices.csv", { exact: false }).first().waitFor();
  const p = { ...project, slug: "cinema-city", name: "Cinema City", motion: null };
  replies.push(result([
    tool("set_project_facts", { name: p.name, developer: p.developer, location: p.location, district: p.district, status: p.status, floors: p.floors, amenities: p.amenities, mapQuery: p.mapQuery, pricePerSqmUsd: p.pricePerSqmUsd }, "facts"),
    tool("set_texts", { about: p.about, highlight: p.highlight, imageAlt: p.imageAlt }, "texts"),
    tool("set_units", { mode: "replace", units, sourceFiles: ["Mock prices.csv"] }, "units"),
    tool("set_plan_names", { plans: p.plans.map(plan => ({ boardPlan: plan.boardPlan, name: plan.name, planImage: plan.planImage, id: plan.id })) }, "plans"),
    tool("add_photos", { photos: p.gallery, main: p.image }, "photos"), tool("ask_office", { id: "handover", question }, "question"),
  ], "tool_use"), textReply(`ფაილების მონაცემებით პროექტის შეთავაზება მომზადდა.\n${question}`));
  await page.getByLabel("შეტყობინება", { exact: true }).fill("ფაილებიდან პროექტის შეთავაზება მოამზადე."); await page.getByRole("button", { name: "გაგზავნა", exact: true }).click();
  await page.getByText("ფაილების მონაცემებით პროექტის შეთავაზება მომზადდა.", { exact: false }).waitFor();
  assert.equal(projectWrites, 0); assert.equal(stageRequests, 1); assert.equal(apiTurns, 2); assert.equal(await page.getByRole("button", { name: "საიტზე განთავსება" }).isDisabled(), true);
  await page.screenshot({ path: `${output}/assistant-new-1440.png`, fullPage: true });
  await page.reload(); await page.getByRole("heading", { name: "ასისტენტი", exact: true }).waitFor(); await page.getByLabel("წინა საუბრები", { exact: true }).selectOption("qa-conversation");
  await page.getByText("ფაილების მონაცემებით პროექტის შეთავაზება მომზადდა.", { exact: false }).waitFor(); assert.equal(apiTurns, 2, "Reload must not resume inference");
  const answer = "დიახ, 2030 წლის მეოთხე კვარტალია.";
  replies.push(result([tool("resolve_question", { id: "handover", answer }, "answer"), tool("set_project_facts", { handover: { year: 2030, quarter: 4 } }, "date")], "tool_use"), textReply("პროექტის შეთავაზება შეგიძლიათ მარჯვნივ გადაამოწმოთ და თავად დაადასტუროთ."));
  await page.getByLabel("შეტყობინება", { exact: true }).fill(answer); await page.getByRole("button", { name: "გაგზავნა", exact: true }).click();
  await page.getByText("პროექტის შეთავაზება შეგიძლიათ მარჯვნივ გადაამოწმოთ", { exact: false }).waitFor(); assert.equal(await page.getByRole("button", { name: "საიტზე განთავსება" }).isDisabled(), false);
  const before = structuredClone(stored); staleConfirm = true;
  await page.getByRole("button", { name: "საიტზე განთავსება" }).click(); await page.getByText("პროექტის შეთავაზება შეიცვალა.", { exact: false }).waitFor(); assert.equal(projectWrites, 0); stored = before;
  await page.getByRole("button", { name: "საიტზე განთავსება" }).click(); await page.getByText("პროექტი საიტზე განახლდა.", { exact: true }).waitFor(); assert.equal(projectWrites, 1); assert.ok(calls.includes("complete"));
  await page.getByRole("button", { name: "ახალი", exact: true }).click(); await page.getByRole("button", { name: "პროექტის ცვლილება", exact: true }).click();
  await page.getByLabel("პროექტი", { exact: true }).selectOption("tbilisi-acres"); await page.getByRole("button", { name: "საუბრის დაწყება" }).click();
  const first = units.find(u => u.status === "available"); replies.push(result([tool("set_units", { mode: "merge", units: [{ ...first, status: "sold" }] }, "sale")], "tool_use"), textReply(`ბინა ${first.number} გაყიდულად მონიშნულია შეთავაზებაში. გადაამოწმეთ და დაადასტურეთ ცვლილება.`));
  await page.getByLabel("შეტყობინება", { exact: true }).fill(`ბინა ${first.number} გაყიდულია.`); await page.getByRole("button", { name: "გაგზავნა", exact: true }).click(); await page.getByText("გაყიდულად მონიშნულია შეთავაზებაში", { exact: false }).waitFor();
  await page.screenshot({ path: `${output}/assistant-edit-1440.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 }); await page.getByRole("button", { name: /^პროექტი ·/ }).click(); await page.screenshot({ path: `${output}/assistant-edit-390.png`, fullPage: true });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "No horizontal page overflow");
  await page.getByRole("button", { name: "ცვლილებების დადასტურება" }).click(); await page.getByText("პროექტი საიტზე განახლდა.", { exact: true }).waitFor();
  assert.equal(projectWrites, 2); assert.ok(calls.includes("confirm_edit")); assert.deepEqual(stored.draft.project.motion, project.motion);
  await page.setViewportSize({ width: 1440, height: 1080 }); await page.getByRole("button", { name: "ახალი", exact: true }).click();
  await page.getByRole("button", { name: "ახალი პროექტი", exact: true }).click(); await page.getByLabel("ბმულის ბოლო ნაწილი", { exact: true }).fill("vip-qa");
  await page.getByLabel("პროექტის წვდომა", { exact: true }).selectOption("vip"); await page.getByRole("button", { name: "საუბრის დაწყება" }).click();
  const png = await sharp({ create: { width: 2, height: 2, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 0.5 } } }).png().toBuffer();
  await page.locator('input[type="file"]').setInputFiles({ name: "mock-photo.png", mimeType: "image/png", buffer: png });
  await page.getByText("mock-photo.png · გვ. 1", { exact: true }).waitFor(); assert.equal(uploadAccess.at(-1), "authenticated"); assert.ok(sources[0].photoUrl.includes("/authenticated/"));
  await page.getByRole("button", { name: "საუბრის დახურვა", exact: true }).click(); await page.getByText("საუბარი დახურულია. წაკითხვის ასლები წაშლილია.", { exact: true }).waitFor(); assert.equal(sources.length, 0);
  assert.deepEqual(errors, []);
  await writeFile(`${output}/assistant-browser-result.json`, JSON.stringify({ mockedOnly: true, apiTurns, stageRequests, mockedPublicationTransactions: projectWrites, staleNewConfirmationRefused: true, vipUploadProtected: true, reloadDidNotResume: true, phoneOverflow: false, errors }, null, 2));
  process.stdout.write("Assistant browser QA passed: new/edit confirmation, reload, 1440px/390px, intercepted services only.\n");
} catch (error) {
  await page.screenshot({ path: `${output}/assistant-browser-failure.png`, fullPage: true });
  await writeFile(`${output}/assistant-browser-failure.json`, JSON.stringify({ url: page.url(), text: await page.locator("body").innerText(), errors, calls, failure: error.message }, null, 2));
  throw error;
} finally { await browser.close(); }
