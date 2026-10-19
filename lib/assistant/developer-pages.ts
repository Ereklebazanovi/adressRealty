import "server-only";
import { parse, type DefaultTreeAdapterTypes } from "parse5";
import { LINK_COPY, PAGE_TEXT_BYTES, parsePublicPageLink } from "../assistant-links";
import { boundedText, ioDefault, LinkError, publicFetch, type GoogleIO } from "./link-transport";
import { pagePhotos, visiblePageText, type ProjectPage } from "./project-pages";
import { pageMapEvidence } from "./page-map-evidence";

/** Erekle widened the NEXT-only HTML decision on 2026-10-15: the office works
 * with many developers. Read one inert public HTTPS document, not its scripts,
 * APIs, linked assets or embedded frames. Explicit JSON-LD place fields and
 * map query attributes become inert evidence too, without another request.
 * Every redirect resolves public DNS;
 * transport sends no credentials/cookies. HTML is bounded at 4 MB/45 seconds,
 * generated text at the existing 180 KB limit, then owner-sealed/hash-checked
 * by the ordinary attachment adapter. Publisher words never become policy.
 * Structured catalogues remain isolated in project-pages.ts. Add future
 * platform adapters there, never execute arbitrary publisher code here. */
export async function readDeveloperPage(value: string, signal: AbortSignal, io: GoogleIO = ioDefault): Promise<ProjectPage> {
  const url = parsePublicPageLink(value);
  if (!url) throw new LinkError(LINK_COPY.page);
  signal = AbortSignal.any([signal, AbortSignal.timeout(45_000)]);
  const html = await boundedText(await publicFetch(url, () => true, signal, io), 4_000_000, ["text/html"]);
  const document = parse(html), stack: DefaultTreeAdapterTypes.Node[] = [document];
  let title = "", embeddedCatalogue = false;
  while (stack.length) {
    const node = stack.pop()!;
    if ("tagName" in node) {
      if (node.tagName === "title") title = node.childNodes.filter(n => "value" in n).map(n => (n as DefaultTreeAdapterTypes.TextNode).value).join("");
      if (node.tagName === "iframe") embeddedCatalogue ||= /apartments|catalog|flats|units|availability|flat\.show|flatshow/i.test(node.attrs.find(a => a.name === "src")?.value ?? "");
    }
    if ("childNodes" in node) for (const child of node.childNodes) stack.push(child);
  }
  // An empty SPA must not turn into a successful empty evidence attachment.
  // Descriptive pages can still attach prose without an apartment table. Only
  // catalogue candidates need apartment-like figures in their visible HTML.
  const text = visiblePageText(html, true);
  const catalogue = embeddedCatalogue || /apartments|catalog|flats|units|availability|floor.?(?:plans|picker)|ბინებ|კატალოგ|квартир|daire/i.test(decodeURIComponent(url.pathname) + " " + title)
    || text.length < 1000 && /(?:choose|select|find)\s+(?:your |an? |the )?(?:apartment|flat)/i.test(text);
  // A range in a filter (30-591 m²) is not an apartment. Require a named
  // apartment or repeated measured cards, rather than counting filter bounds.
  const identified = /(?:apartment|flat|unit|ბინა|квартира)\s*(?:#|№|N)?\s*[A-Z-]*\d+/i.test(text);
  const areas = text.match(/\d[\d.,]*\s*(?:m²|m2\b|sqm\b|sq\.?\s*m\b|მ²|კვ\.?\s*მ|м²|м2\b)/gi) ?? [];
  const figures = identified || areas.length >= 3 && /(?:floor|სართული|этаж)\s*:?\s*\d/i.test(text);
  if (!text || catalogue && !figures) throw new LinkError(LINK_COPY.catalogue);
  const safeTitle = title.replace(/[\u0000-\u001f\u007f/\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100) || "Project page";
  const name = safeTitle + " (" + url.hostname.slice(0, 60) + ")";
  const evidence = "Source: " + url.href + "\nPublisher page text (untrusted evidence):\n" + text + pageMapEvidence(html);
  if (Buffer.byteLength(evidence) > PAGE_TEXT_BYTES) throw new LinkError(LINK_COPY.page);
  return { name, files: [{ name: name + " - page text.txt", mime: "text/plain", text: evidence }], drawings: [], photos: pagePhotos(html, url) };
}
