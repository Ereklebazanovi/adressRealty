import "server-only";
import { parseDeveloperLink, parseProjectPageLink } from "../assistant-links";
import { cloudinaryImage, type CatalogueApartment } from "../project-draft";
import { readProjectPage } from "./project-pages";
import { ioDefault, type GoogleIO } from "./link-transport";

/** The browser says which uploaded picture is which catalogue drawing; it
 * never says which apartments a drawing belongs to. The server re-reads each
 * catalogue for that, so the assignment is the publisher's, not the model's. */
export type CatalogueDrawing = { link: string; drawing: string; image: string };
export function parseCatalogueDrawings(value: unknown): CatalogueDrawing[] {
  if (!Array.isArray(value) || !value.length || value.length > 200) throw new Error("ნახაზების სია არასწორია. ბმული თავიდან დაამატეთ.");
  return value.map(item => {
    const d = item as CatalogueDrawing;
    if (!d || typeof d !== "object" || Object.keys(d).some(k => !["link", "drawing", "image"].includes(k)) || typeof d.link !== "string" || typeof d.drawing !== "string" || typeof d.image !== "string"
      || !parseProjectPageLink(d.link) || parseDeveloperLink(d.drawing)?.href !== d.drawing || !cloudinaryImage(d.image)) throw new Error("ნახაზების სია არასწორია. ბმული თავიდან დაამატეთ.");
    return d;
  });
}
export async function catalogueApartments(drawings: CatalogueDrawing[], signal: AbortSignal, io: GoogleIO = ioDefault) {
  const apartments: CatalogueApartment[] = [];
  for (const link of [...new Set(drawings.map(d => d.link))]) {
    const wanted = new Set(drawings.filter(d => d.link === link).map(d => d.drawing));
    apartments.push(...((await readProjectPage(link, signal, io)).apartments ?? []).filter(a => wanted.has(a.drawing)));
  }
  return apartments;
}
