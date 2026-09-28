import { spawn } from "node:child_process";
import { mkdtemp, readFile, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/**
 * Chrome's --window-size has a 504px minimum on Windows. CDP's device metric
 * override produces a real 390px layout instead of a cropped desktop one.
 * Run after `npm run start -- -p 3100`, for example:
 * node scripts/qa-screenshots.mjs /en/vip vip
 */
const route = process.argv[2] ?? "/en/vip";
const name = process.argv[3] ?? "page";
const position = process.argv[4] ?? "top";
if (!/^\/[a-z0-9/_-]*$/.test(route) || !/^[a-z0-9-]+$/.test(name) || !["top", "bottom"].includes(position)) {
  throw new Error("Expected a local path and a simple screenshot name");
}
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const profile = await mkdtemp(join(tmpdir(), "adress-qa-"));
const chrome = spawn(chromePath, [
  "--headless=new", "--no-sandbox", "--hide-scrollbars",
  "--force-prefers-reduced-motion", "--remote-debugging-port=0",
  `--user-data-dir=${profile}`, "about:blank",
], { windowsHide: true, stdio: "ignore" });
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

async function portOfChrome() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const active = await readFile(join(profile, "DevToolsActivePort"), "utf8");
      return Number(active.split(/\r?\n/)[0]);
    } catch {
      await pause(200);
    }
  }
  throw new Error("Chrome debugging port did not open");
}

async function openTab(port) {
  const response = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" });
  if (!response.ok) throw new Error(`Chrome target failed: ${response.status}`);
  const target = await response.json();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done, fail) => {
    socket.addEventListener("open", done, { once: true });
    socket.addEventListener("error", fail, { once: true });
  });
  let nextId = 0;
  const pending = new Map();
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (!message.id) return;
    const callbacks = pending.get(message.id);
    if (!callbacks) return;
    pending.delete(message.id);
    if (message.error) callbacks.reject(new Error(message.error.message));
    else callbacks.resolve(message.result);
  });
  return {
    socket,
    call(method, params = {}) {
      const id = ++nextId;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
  };
}

try {
  const port = await portOfChrome();
  const outputDir = resolve("artifacts", "qa");
  await mkdir(outputDir, { recursive: true });
  for (const width of [390, 1366]) {
    const tab = await openTab(port);
    try {
      await tab.call("Page.enable");
      await tab.call("Runtime.enable");
      await tab.call("Emulation.setDeviceMetricsOverride", {
        width, height: width === 390 ? 844 : 900,
        deviceScaleFactor: 1, mobile: width === 390,
      });
      await tab.call("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-motion", value: "reduce" }],
      });
      await tab.call("Page.navigate", { url: `http://127.0.0.1:3100${route}` });
      await pause(3000);
      if (position === "bottom") {
        await tab.call("Runtime.evaluate", {
          expression: "scrollTo(0, document.documentElement.scrollHeight)",
        });
        await pause(700);
      }
      const metrics = await tab.call("Runtime.evaluate", {
        expression: "({innerWidth, scrollWidth: document.documentElement.scrollWidth})",
        returnByValue: true,
      });
      const actual = metrics.result.value;
      if (actual.innerWidth !== width) throw new Error(`Expected ${width}px, got ${actual.innerWidth}px`);
      const screenshot = await tab.call("Page.captureScreenshot", {
        format: "png", captureBeyondViewport: false,
      });
      const path = join(outputDir, `${name}-${width}.png`);
      await writeFile(path, Buffer.from(screenshot.data, "base64"));
      console.log(`${path}: viewport ${width}px, document ${actual.scrollWidth}px`);
    } finally {
      tab.socket.close();
    }
  }
} finally {
  chrome.kill();
}
