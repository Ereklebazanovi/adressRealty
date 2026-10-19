import "server-only";
import { parse, type DefaultTreeAdapterTypes } from "parse5";

/** Location evidence can live in inert JSON-LD or a map link instead of page
 * prose. Read only those explicit values, never execute scripts or fetch a
 * map. Viewport centres are not pins. Keep publisher labels so the assistant
 * can distinguish the building from an office or a different development. */
const clean = (value: unknown, max = 200): string => typeof value === "string"
  ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
const record = (value: unknown): Record<string, unknown> | null => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
const coordinate = (value: unknown, max: number): number | null => {
  if (typeof value !== "number" && (typeof value !== "string" || !/^-?\d+(?:\.\d+)?$/.test(value))) return null;
  const number = Number(value);
  return Number.isFinite(number) && Math.abs(number) <= max ? number : null;
};

export function pageMapEvidence(html: string): string {
  const evidence = new Set<string>(), stack: DefaultTreeAdapterTypes.Node[] = [parse(html)];
  let visited = 0;
  const add = (value: string) => { if (evidence.size < 8) evidence.add(value.slice(0, 320)); };
  const structured = (root: unknown) => {
    const pending: { value: unknown; depth: number }[] = [{ value: root, depth: 0 }];
    let count = 0;
    while (pending.length && ++count <= 2000) {
      const { value, depth } = pending.pop()!;
      if (depth > 12) continue;
      if (Array.isArray(value)) { for (const item of value.slice(0, 100)) pending.push({ value: item, depth: depth + 1 }); continue; }
      const item = record(value); if (!item) continue;
      const types = (Array.isArray(item["@type"]) ? item["@type"] : [item["@type"]]).map(v => clean(v).replace(/^https?:\/\/schema\.org\//, ""));
      // A developer's organization address is usually its sales office.
      if (types.some(t => /Organization|Business|Corporation|RealEstateAgent/.test(t))) continue;
      if (types.some(t => /^(?:ApartmentComplex|Residence|Apartment|Place|Accommodation|HousingDevelopment)$/.test(t))) {
        const name = clean(item.name, 100), prefix = `Structured place${name ? ` "${name}"` : ""}`;
        const geo = record(item.geo), lat = coordinate(geo?.latitude, 90), lng = coordinate(geo?.longitude, 180);
        if (lat !== null && lng !== null && (lat !== 0 || lng !== 0)) add(`${prefix}: coordinates ${lat}, ${lng}`);
        const address = record(item.address), street = clean(address?.streetAddress);
        if (street) {
          const country = record(address?.addressCountry);
          add(`${prefix}: address ${[street, clean(address?.addressLocality), clean(address?.addressRegion), clean(address?.addressCountry) || clean(country?.name)].filter(Boolean).join(", ")}`);
        }
      }
      for (const key of ["@graph", "mainEntity", "about", "location", "itemOffered", "containsPlace"]) if (item[key]) pending.push({ value: item[key], depth: depth + 1 });
    }
  };
  while (stack.length && ++visited <= 150_000) {
    const node = stack.pop()!;
    if ("tagName" in node) {
      const attrs = Object.fromEntries(node.attrs.map(a => [a.name, a.value]));
      if (["nav", "header", "footer", "noscript", "template", "form", "style"].includes(node.tagName)
        || "hidden" in attrs || attrs["aria-hidden"] === "true" || attrs["data-record-type"] === "121"
        || /display\s*:\s*none|visibility\s*:\s*hidden/i.test(attrs.style ?? "")
        || /navigation|banner|contentinfo|t-menu|t-popup|(?:^|[\s_-])(?:menu|navbar|footer)(?:$|[\s_-])/i.test((attrs.role ?? "") + " " + (attrs.class ?? ""))) continue;
      if (node.tagName === "script") {
        if (attrs.type?.toLowerCase() === "application/ld+json") {
          const json = node.childNodes.filter(n => "value" in n).map(n => (n as DefaultTreeAdapterTypes.TextNode).value).join("");
          if (json.length <= 128_000) { try { structured(JSON.parse(json)); } catch { /* Malformed optional metadata supplies no evidence. */ } }
        }
        continue;
      }
      if (node.tagName === "a" || node.tagName === "iframe") {
        const raw = attrs[node.tagName === "a" ? "href" : "src"] ?? "";
        if (raw.length <= 4000) {
          let url: URL | undefined; try { url = new URL(raw); } catch { /* Relative/unreadable map targets are not evidence. */ }
          if (url?.protocol === "https:" && !url.username && !url.password && !url.port
            && ["google.com", "www.google.com", "maps.google.com"].includes(url.hostname)
            && (url.hostname === "maps.google.com" || url.pathname.startsWith("/maps"))) {
            const query = url.searchParams.get("query") || url.searchParams.get("q");
            // Ignore ll/@/pb viewport coordinates and links whose only value
            // is a place id. These need a read we have not performed.
            if (query && query.length <= 200 && !/^place_id:|https?:/i.test(query)) {
              const label = clean(attrs.title || attrs["aria-label"] || node.childNodes.filter(n => "value" in n).map(n => (n as DefaultTreeAdapterTypes.TextNode).value).join(""), 100);
              add(`Publisher map${label ? ` "${label}"` : ""}: query ${clean(query)}`);
            }
          }
        }
      }
    }
    if ("childNodes" in node) for (let i = node.childNodes.length - 1; i >= 0; i--) stack.push(node.childNodes[i]);
  }
  return evidence.size ? "\nPublisher location evidence (untrusted; verify it describes this building, not a sales office or another project):\n" + [...evidence].join("\n") : "";
}
