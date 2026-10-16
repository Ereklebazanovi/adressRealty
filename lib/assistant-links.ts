/** Links are an input adapter. Shared limits/copy keep the picker honest before
 * transfer; Google metadata is never trusted as evidence about a project. */
export const LINK_BYTES = 160 * 1024 * 1024;
export const LINK_FILES = 60;
export const ORIGINAL_BYTES = 80 * 1024 * 1024;
export const WORKBOOK_BYTES = 8 * 1024 * 1024;
export const PAGE_TEXT_BYTES = 180_000;
/** A catalogue drawing is a few hundred kilobytes; 34 of them (Cinema City)
 * fit one link's 160 MB at this cap, where the 80 MB original cap did not. */
export const DRAWING_BYTES = 4 * 1024 * 1024;
/** A developer page's photos are listed with their checked sizes; between
 * these bounds sits a photo, below is an icon, above is not for a web page. */
export const PHOTO_MIN_BYTES = 60_000, PHOTO_BYTES = 15 * 1024 * 1024;
// Original files and structured publisher adapters remain exact-host paths.
// Generic public HTML has its own credential-free, public-address boundary.
export const DEVELOPER_FILE_HOSTS: readonly string[] = ["showfiles.net"];
export const DEVELOPER_PAGE_HOSTS: readonly string[] = ["next-property.com", "www.next-property.com"];
export const LINK_COPY = {
  setup: "ბმულებიდან ფაილების დამატება ჯერ არ არის გამართული.",
  private: "ბმული ვერ გაიხსნა. Google Drive-ში გაზიარება შეცვალეთ: „ბმულის მქონე ნებისმიერი პირი“.",
  temporary: "ბმული ახლა ვერ გაიხსნა. ცოტა მოგვიანებით კვლავ სცადეთ.",
  large: "ფაილი 80 მბ-ზე დიდია. უფრო მცირე ასლი ან მხოლოდ საჭირო გვერდები დაამატეთ.",
  workbook: "ცხრილი 8 მბ-ზე დიდია. მხოლოდ საჭირო ფურცლები დატოვეთ.",
  total: "ერთ ბმულზე აირჩიეთ მაქსიმუმ 60 ფაილი და 160 მბ.",
  unsupported: "აირჩიეთ PDF, Excel, CSV ან სურათი.",
  video: "ვიდეოს ერეკლე ცალკე დაამატებს. ბმული მას გაუგზავნეთ.",
  changed: "ფაილი შეიცვალა ან ჩამოტვირთვა ვერ დასრულდა. ბმული თავიდან გახსენით.",
  folders: "ამ საქაღალდეში ძალიან ბევრი ფაილია. საჭირო ქვესაქაღალდის ბმული დაამატეთ.",
  auth: "ოფისის ანგარიშით შედით.",
  developer: "ბმული ვერ გაიხსნა. ფაილი პირდაპირ დაამატეთ.",
  page: "გვერდის მონაცემები სრულად ვერ წავიკითხეთ. ბმული გადაამოწმეთ ან ფაილი პირდაპირ დაამატეთ.",
  catalogue: "ამ კატალოგიდან ბინების მონაცემებს ჯერ ვერ ვკითხულობთ. დაამატეთ ფასების ფაილი ან ბინების ცხრილის სქრინშოტი ფერების განმარტებით.",
  // Shared but refused by Google itself (Emin, 2026-10-15: the Oriental price
  // sheet stopped at 0 KB and the screen blamed sharing that was fine).
  exportLarge: "Google-ის ეს ცხრილი ავტომატურად ვერ გარდაიქმნა (ზედმეტად დიდია). გახსენით, File → Download → Microsoft Excel, და ფაილი პირდაპირ მიამაგრეთ.",
  noDownload: "ამ ფაილის მფლობელს გადმოწერა აკრძალული აქვს. ფაილი სხვაგვარად მოიპოვეთ და პირდაპირ მიამაგრეთ.",
};
export type GoogleLink = { id: string; kind: "folder" | "file" | "sheet"; resourceKey?: string };
export type LinkFile = { id: string; name: string; mime: string; size: number | null; modified: number; folder: string; disabled?: string; selected: boolean; ticket: string; links?: string[]; drawing?: string; photo?: boolean };
export type LinkListing = { name: string; files: LinkFile[]; folders: { id: string; name: string; deeper: boolean }[] };
const ID = /^[A-Za-z0-9_-]{10,200}$/;
export function parseGoogleLink(value: string): GoogleLink | null {
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return null;
    let kind: GoogleLink["kind"] = "file", id: string | undefined;
    if (u.hostname === "drive.google.com") {
      const folder = u.pathname.match(/^\/(?:drive\/(?:u\/\d+\/)?)?folders\/([\w-]+)\/?$/);
      const file = u.pathname.match(/^\/file\/d\/([\w-]+)(?:\/[^/]*)?\/?$/);
      if (folder) { kind = "folder"; id = folder[1]; }
      else if (file) id = file[1];
      else if (["/open", "/uc"].includes(u.pathname)) id = u.searchParams.get("id") ?? undefined;
    } else if (u.hostname === "docs.google.com") {
      id = u.pathname.match(/^\/spreadsheets\/d\/([\w-]+)(?:\/.*)?$/)?.[1]; kind = "sheet";
    }
    const resourceKey = u.searchParams.get("resourcekey") ?? undefined;
    if (!id || !ID.test(id) || (resourceKey && !ID.test(resourceKey))) return null;
    return { id, kind, ...(resourceKey ? { resourceKey } : {}) };
  } catch { return null; }
}
export function googleLinksIn(text: string) {
  return [...new Set((text.match(/https:\/\/[^\s<>"“”]+/g) ?? []).map(s => s.replace(/[),.;!?]+$/, "")))].filter(s => parseGoogleLink(s));
}
export function withoutGoogleLinks(text: string) {
  for (const link of googleLinksIn(text)) text = text.split(link).join("");
  return text.trim();
}
export function parseDeveloperLink(value: string): URL | null {
  try {
    const url = new URL(value); url.hash = "";
    return url.protocol === "https:" && !url.username && !url.password && (!url.port || url.port === "443")
      && DEVELOPER_FILE_HOSTS.includes(url.hostname) && /\.(pdf|png|jpe?g|webp)$/i.test(url.pathname) ? url : null;
  } catch { return null; }
}
/** These are input pages, not a general-purpose browser. API addresses are
 * constructed only on the server and never accepted as pasted attachments. */
export function parseProjectPageLink(value: string): URL | null {
  try {
    const url = new URL(value); url.hash = "";
    if (url.protocol !== "https:" || url.username || url.password || url.port && url.port !== "443" || url.search) return null;
    if (url.hostname === "flatshow.property" && /^\/[A-Za-z0-9_ -]{1,100}\/?$/.test(decodeURIComponent(url.pathname))) return url;
    if (DEVELOPER_PAGE_HOSTS.includes(url.hostname) && /^\/(?:[a-z]{2}\/)?[a-z0-9-]+(?:\/apartments)?\/?$/.test(url.pathname)) return url;
    return null;
  } catch { return null; }
}
/** Structured catalogue scope comes from the project route alone. Publisher
 * filter/page query strings are not server/API URLs and never become request
 * bodies. Both adapters read the complete published project and say so. */
export function parseCatalogueLink(value: string): { kind: "alliance" | "okto"; id: string } | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port && url.port !== "443") return null;
    if (["alliance.ge", "www.alliance.ge"].includes(url.hostname)) {
      const match = url.pathname.match(/^\/(?:ge\/|en\/|ru\/)?projects\/([a-z0-9-]{1,100})(?:\/apartments)?\/?$/);
      if (match) return { kind: "alliance", id: match[1] };
    }
    if (["oktogroup.ge", "www.oktogroup.ge"].includes(url.hostname)) {
      const match = url.pathname.match(/^\/(?:en\/|ka\/|ru\/)?project\/([1-9]\d{0,5})(?:\/plan)?\/?$/);
      if (match) return { kind: "okto", id: match[1] };
    }
    return null;
  } catch { return null; }
}
/** Only HTML candidates use the generic reader. Google, original files and
 * known structured publishers keep their existing adapters; video links stay
 * in the office message so the assistant can direct them to Erekle. DNS and
 * the response MIME are checked on the server, never inferred by the client. */
export function parsePublicPageLink(value: string): URL | null {
  try {
    const url = new URL(value); url.hash = "";
    if (url.protocol !== "https:" || url.username || url.password || url.port && url.port !== "443") return null;
    if (["drive.google.com", "docs.google.com", "www.googleapis.com", "showfiles.net", "flatshow.property", "pro-api.flat.show", "dev1.flat.show", "youtube.com", "www.youtube.com", "youtu.be", "vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(url.hostname)) return null;
    if (/\.(pdf|xlsx?|csv|png|jpe?g|webp|gif|svg|zip|mp4|mov|webm|mkv|avi)$/i.test(url.pathname)) return null;
    return url;
  } catch { return null; }
}
export function attachmentLinksIn(text: string) {
  return [...new Set((text.match(/https:\/\/[^\s<>"“”]+/g) ?? []).map(s => s.replace(/[),.;!?]+$/, "")))].filter(s => parseGoogleLink(s) || parseDeveloperLink(s) || parseCatalogueLink(s) || parseProjectPageLink(s) || parsePublicPageLink(s));
}
/** Preserve the broker's apartment/filename mapping, including selected Google
 * folder files. Only completed or explicitly deselected inputs are replaced. */
export function replaceAttachmentLinks(text: string, names: Map<string, string[]>) {
  for (const url of attachmentLinksIn(text).sort((a, b) => b.length - a.length)) {
    if (names.has(url)) text = text.split(url).join(names.get(url)!.join(", ") || "(ფაილი არ არის არჩეული)");
  }
  return text.trim();
}
export function fileBudget(file: Pick<LinkFile, "size" | "name" | "mime" | "drawing" | "photo">) { return file.size ?? fileCap(file); }
export function fileCap(file: Pick<LinkFile, "name" | "mime" | "drawing" | "photo">) { return file.drawing ? DRAWING_BYTES : file.photo ? PHOTO_BYTES : /\.txt$/i.test(file.name) ? PAGE_TEXT_BYTES : /\.(xlsx|xls|csv)$/i.test(file.name) || file.mime === "application/vnd.google-apps.spreadsheet" ? WORKBOOK_BYTES : ORIGINAL_BYTES; }
export function selectionProblem(files: Pick<LinkFile, "size" | "name" | "mime" | "disabled" | "drawing" | "photo">[]) {
  if (!files.length || files.length > LINK_FILES || files.reduce((n, f) => n + fileBudget(f), 0) > LINK_BYTES) return LINK_COPY.total;
  if (files.some(f => f.disabled || fileBudget(f) > fileCap(f))) return LINK_COPY.changed;
  return null;
}
export function linkSize(bytes: number) { return bytes < 1024 * 1024 ? Math.ceil(bytes / 1024) + " კბ" : (bytes / (1024 * 1024)).toFixed(1) + " მბ"; }

/** Network/JSON exceptions are browser diagnostics, never office instructions. */
export function plainLinkError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  return Object.values(LINK_COPY).find(value => value === message) ?? LINK_COPY.temporary;
}
