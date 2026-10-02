import { spawn } from "node:child_process";
import { mkdtemp, readFile, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";

/* A real Chrome, with CDP device metrics rather than Windows' minimum window
 * width. Network accounting includes in-flight media, and activation uses
 * trusted pointer events so audio checks exercise browser gesture policy. */
const base = process.argv[2] ?? "https://adressrealty.com";
const label = process.argv[3] ?? "production";
const out = resolve("artifacts/motion", label);
await mkdir(out, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), "adress-motion-qa-"));
const chrome = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", [
  "--headless=new", "--no-sandbox", "--hide-scrollbars", "--remote-debugging-port=0",
  `--user-data-dir=${profile}`, "about:blank",
], { windowsHide: true, stdio: "ignore" });
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const report = { base, checkedAt: new Date().toISOString(), widths: [], preferences: [] };
let port;
for (let i = 0; i < 60; i++) {
  try { port = Number((await readFile(join(profile, "DevToolsActivePort"), "utf8")).split(/\r?\n/)[0]); break; }
  catch { await pause(200); }
}
if (!port) { chrome.kill(); throw new Error("Chrome did not start"); }
async function open(width, preference) {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done, fail) => { socket.addEventListener("open", done, { once: true }); socket.addEventListener("error", fail, { once: true }); });
  let nextId = 0;
  const pending = new Map();
  const requests = new Map();
  const errors = [];
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const task = pending.get(message.id);
      if (!task) return;
      pending.delete(message.id);
      if (message.error) task.reject(new Error(message.error.message)); else task.resolve(message.result);
    } else {
      const p = message.params;
      if (message.method === "Network.requestWillBeSent") requests.set(p.requestId, { url: p.request.url, bytes: 0, status: 0 });
      const request = p?.requestId && requests.get(p.requestId);
      if (request && message.method === "Network.dataReceived") request.bytes += p.encodedDataLength;
      if (request && message.method === "Network.loadingFinished") request.bytes = p.encodedDataLength;
      if (request && message.method === "Network.responseReceived") { request.status = p.response.status; request.headers = p.response.headers; }
      if (message.method === "Runtime.exceptionThrown") errors.push(p.exceptionDetails.text);
      if (message.method === "Log.entryAdded" && p.entry.level === "error") errors.push(p.entry.text);
    }
  });
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  };
  await call("Page.enable"); await call("Runtime.enable"); await call("Log.enable"); await call("Network.enable");
  await call("Network.setCacheDisabled", { cacheDisabled: true });
  await call("Emulation.setDeviceMetricsOverride", { width, height: width === 390 ? 844 : 1000, deviceScaleFactor: 1, mobile: width === 390 });
  await call("Emulation.setTouchEmulationEnabled", { enabled: width === 390, maxTouchPoints: 1 });
  await call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: preference === "reduce" ? "reduce" : "no-preference" }] });
  if (preference === "saveData") await call("Page.addScriptToEvaluateOnNewDocument", { source: "Object.defineProperty(navigator.connection, 'saveData', {get: () => true})" });
  const waitFor = async (expression) => {
    for (let attempt = 0; attempt < 100; attempt++) { if (await evaluate(expression)) return; await pause(200); }
    throw new Error(`Timed out: ${expression}`);
  };
  const navigate = async (route) => {
    requests.clear(); errors.length = 0;
    await call("Page.navigate", { url: `${base}${route}` });
    await waitFor("document.querySelector('[data-project-loop]') !== null && document.readyState === 'complete'");
    await pause(2500);
    assert.equal(await evaluate("innerWidth"), width);
    assert.equal(await evaluate("document.documentElement.scrollWidth"), width, "Horizontal overflow");
  };
  const media = () => [...requests.values()].filter((r) => /\.mp4(?:\?|$)/.test(r.url));
  const bytes = () => [...requests.values()].reduce((sum, r) => sum + r.bytes, 0);
  const screenshot = async (name) => {
    const result = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    await writeFile(join(out, `${name}-${width}.png`), Buffer.from(result.data, "base64"));
  };
  const pointer = async (type, x, y) => call("Input.dispatchMouseEvent", { type, x, y, ...(type === "mouseMoved" ? {} : { button: "left", clickCount: 1 }) });
  const click = async (selector) => {
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center'})`);
    await pause(600);
    const rect = await evaluate(`(() => {const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await pointer("mouseMoved", rect.x, rect.y); await pointer("mousePressed", rect.x, rect.y); await pointer("mouseReleased", rect.x, rect.y);
  };
  return { socket, call, evaluate, navigate, waitFor, screenshot, media, bytes, click, pointer, requests, errors };
}
const state = `Array.from(document.querySelectorAll('[data-project-loop],[data-project-film]')).map(v=>({loop:v.hasAttribute('data-project-loop'),src:v.getAttribute('src'),paused:v.paused,time:v.currentTime,muted:v.muted,volume:v.volume,controls:v.controls,playing:v.dataset.playing,width:v.videoWidth,height:v.videoHeight,audioBytes:v.webkitAudioDecodedByteCount,opacity:getComputedStyle(v).opacity,error:v.error?.code}))`;
try {
  for (const width of [390, 1440]) {
    const tab = await open(width);
    const item = { width };
    try {
      await tab.navigate("/en/projects");
      item.pointer = await tab.evaluate("({fine:matchMedia('(hover: hover) and (pointer: fine)').matches,coarse:matchMedia('(pointer: coarse)').matches})");
      item.catalogueInitialVideo = tab.media();
      assert.equal(tab.media().length, 0, "Catalogue downloaded video before hover/scroll");
      await tab.evaluate("document.querySelector('[data-project-loop]').closest('article').scrollIntoView({block:'center'})");
      await pause(600);
      if (width === 1440) {
        assert.equal(tab.media().length, 0, "Fine pointer downloaded on scroll");
        const p = await tab.evaluate("(() => {const r=document.querySelector('[data-project-loop]').getBoundingClientRect();return {x:r.x+r.width/2,y:Math.max(100,r.y+r.height/2)}})()");
        await tab.pointer("mouseMoved", p.x, p.y);
      }
      await tab.waitFor("document.querySelector('[data-project-loop]').currentTime > 0.2 && document.querySelector('[data-project-loop]').dataset.playing === 'true'");
      item.cardPlaying = await tab.evaluate(state);
      assert.equal(item.cardPlaying.filter((v) => v.loop && !v.paused).length, 1);
      await tab.screenshot("card-playing");
      if (width === 1440) await tab.pointer("mouseMoved", 5, 5); else await tab.evaluate("scrollTo(0,document.documentElement.scrollHeight)");
      await pause(800);
      item.cardStopped = await tab.evaluate(state);
      assert.ok(item.cardStopped.filter((v) => v.loop).every((v) => v.paused && v.opacity === "0"));

      await tab.navigate("/en/projects/tbilisi-boulevard");
      await tab.waitFor("document.querySelector('[data-project-loop]').currentTime > 0.2");
      item.firstLoadBytes = tab.bytes();
      item.firstLoadMedia = tab.media();
      assert.ok(tab.media().every((r) => r.url.includes("/loop-")), "Film downloaded before tap");
      item.detailInitial = await tab.evaluate(state);
      assert.ok(item.detailInitial.filter((v) => !v.loop).every((v) => v.src === null));
      await tab.screenshot("detail-top");
      item.films = [];
      for (let index = 0; index < 2; index++) {
        await tab.click(`figure:nth-child(${index + 1}) button[aria-label^='Play the film']`);
        await tab.waitFor(`document.querySelectorAll('[data-project-film]')[${index}].currentTime > 0.3`);
        await tab.evaluate(`document.querySelectorAll('[data-project-film]')[${index}].currentTime = ${index === 0 ? 12 : 8}`);
        await pause(1500);
        const film = (await tab.evaluate(state)).filter((v) => !v.loop)[index];
        assert.equal(film.muted, false); assert.equal(film.volume, 1); assert.equal(film.controls, true);
        assert.ok(film.audioBytes > 0, "No audio was decoded");
        assert.equal(film.width, width === 390 ? 1280 : 1920);
        item.films.push(film);
        await tab.screenshot(`film-${index + 1}`);
        await tab.evaluate(`document.querySelectorAll('[data-project-film]')[${index}].pause()`);
      }
      item.network = [...tab.requests.values()];
      item.errors = [...tab.errors];
      assert.deepEqual(item.errors, []);
      for (const request of tab.media()) assert.match(request.headers["cache-control"] ?? request.headers["Cache-Control"] ?? "", /max-age=31536000.*immutable/);
      console.log(JSON.stringify({ width, firstLoadBytes: item.firstLoadBytes, card: "passed", films: "passed" }));
      report.widths.push(item);
    } finally { tab.socket.close(); }
  }
  for (const preference of ["reduce", "saveData", "blockedLoop"]) {
    const tab = await open(390, preference);
    try {
      if (preference === "blockedLoop") await tab.call("Network.setBlockedURLs", { urls: ["*loop*.mp4"] });
      await tab.navigate("/en/projects/tbilisi-boulevard");
      const result = { preference, videos: await tab.evaluate(state), media: tab.media(), bytes: tab.bytes(), imageVisible: await tab.evaluate("(() => {const v=document.querySelector('[data-project-loop]'); const i=v.parentElement.querySelector('img'); return !!i && i.complete && i.naturalWidth>0 && getComputedStyle(v).opacity==='0'})()") };
      assert.equal(result.imageVisible, true);
      if (preference !== "blockedLoop") assert.equal(result.media.length, 0);
      await tab.screenshot(preference);
      report.preferences.push(result);
      console.log(`${preference}: poster fallback passed`);
    } finally { tab.socket.close(); }
  }
} catch (error) {
  report.failure = error.message;
  throw error;
} finally {
  await writeFile(join(out, "report.json"), JSON.stringify(report, null, 2));
  chrome.kill();
}
