import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { LINK_COPY } from "../assistant-links";

/** Public developer HTML is no longer host-allowlisted (Erekle, 2026-10-15).
 * A caller chooses the host policy, but cannot bypass HTTPS, public DNS on
 * every hop, or credential-free manual redirects. No cookies are retained or
 * forwarded. DNS is refusal-only, never pinned (office decision, 2026-10-08). */
export class LinkError extends Error { status: number; constructor(message: string, status = 400) { super(message); this.status = status; } }
export type GoogleIO = { fetch: typeof fetch; resolve: (host: string) => Promise<{ address: string }[]> };
export const ioDefault: GoogleIO = { fetch: (...args) => fetch(...args), resolve: host => lookup(host, { all: true }) };
export function privateAddress(address: string): boolean {
  address = address.replace(/^\[|\]$/g, "").toLowerCase();
  if (isIP(address) === 6) address = new URL(`http://[${address}]/`).hostname.slice(1, -1);
  if (address.startsWith("::ffff:")) {
    const mapped = address.slice(7);
    if (isIP(mapped) === 4) return privateAddress(mapped);
    const hex = mapped.split(":");
    if (hex.length === 2 && hex.every(s => /^[\da-f]{1,4}$/.test(s))) {
      const v = parseInt(hex[0],16) * 65536 + parseInt(hex[1],16);
      return privateAddress([v>>>24, (v>>>16)&255, (v>>>8)&255, v&255].join("."));
    }
    return true;
  }
  if (isIP(address) === 4) {
    const [a,b] = address.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || a === 169 && b === 254 || a === 172 && b >= 16 && b <= 31 || a === 192 && (b === 168 || b === 0 || b === 2 || b === 88) || a === 100 && b >= 64 && b <= 127 || a === 198 && (b === 18 || b === 19 || b === 51) || a === 203 && b === 0;
  }
  // Normalize before checking special-purpose and transition IPv6 ranges.
  const second = parseInt(address.split(":")[1] || "0", 16);
  return isIP(address) !== 6 || !/^[23][\da-f]{3}:/.test(address) || address.startsWith("2001:db8:")
    || address.startsWith("2001:") && second < 0x200 || address.startsWith("2002:") || address.startsWith("3fff:");
}
type PublicRead = { method: "POST"; body: string; headers: { "content-type": string; lang?: string } };
export async function publicFetch(url: URL, hosts: readonly string[] | ((host: string) => boolean), signal: AbortSignal, io: GoogleIO, method: string | PublicRead = "GET") {
  for (let hop = 0; hop <= 4; hop++) {
    signal.throwIfAborted();
    if (url.protocol !== "https:" || url.username || url.password || url.port && url.port !== "443" || !(typeof hosts === "function" ? hosts(url.hostname) : hosts.includes(url.hostname))) throw new LinkError(LINK_COPY.page);
    // lookup itself has no AbortSignal. Race it so an unresponsive resolver
    // cannot leave the office waiting past the page's deadline.
    const addresses = await new Promise<{ address: string }[]>((resolve, reject) => {
      const abort = () => reject(signal.reason);
      signal.addEventListener("abort", abort, { once: true });
      io.resolve(url.hostname.replace(/^\[|\]$/g, "")).then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
    });
    if (!addresses.length || addresses.some(a => privateAddress(a.address))) throw new LinkError(LINK_COPY.page);
    const read = typeof method === "string" ? { method } : method;
    const response = await io.fetch(url.href, { ...read, headers: { ...("headers" in read ? read.headers : {}), "accept-encoding": "identity" }, credentials: "omit", redirect: "manual", cache: "no-store", signal });
    if ([301,302,303,307,308].includes(response.status)) {
      const location = response.headers.get("location"); await response.body?.cancel();
      // A publisher's fixed POST read must not replay a body to a different
      // path after a redirect. GET readers retain their checked redirect path.
      if (!location || hop === 4 || typeof method !== "string") throw new LinkError(LINK_COPY.page);
      url = new URL(location, url); continue;
    }
    if (!response.ok) { await response.body?.cancel(); throw new LinkError(LINK_COPY.page); }
    return response;
  }
  throw new LinkError(LINK_COPY.page);
}
export async function boundedText(response: Response, cap: number, types: readonly string[]) {
  const length = response.headers.get("content-length"), type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (!type || !types.includes(type) || length !== null && (!/^\d+$/.test(length) || Number(length) > cap)) { await response.body?.cancel(); throw new LinkError(LINK_COPY.page); }
  const reader = response.body?.getReader(); if (!reader) throw new LinkError(LINK_COPY.page);
  let bytes = 0, text = ""; const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    while (true) { const { value, done } = await reader.read(); if (done) break; bytes += value.length; if (bytes > cap) throw new LinkError(LINK_COPY.page); text += decoder.decode(value, { stream: true }); }
    return text + decoder.decode();
  } finally { await reader.cancel().catch(() => {}); }
}
