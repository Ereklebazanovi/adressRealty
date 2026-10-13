import type { Availability, AvailabilityUnit } from "./availability";
import type { Project, UnitPlan } from "./data";
import { dict } from "./dictionary";
import { locales, pick, type Locale, type Localized } from "./i18n";
import type { ResolvedItem } from "./selections";

/** A display switch, never a destructive save. Redact before the server hands
 * props to a client: hiding JSX alone still ships prices in the RSC payload.
 * Admin readers deliberately keep the original project and board. */
export function visitorPriceText(text: string, locale: Locale): string {
  // Broker prose can quote a price too. Keep the sentence, replacing explicit
  // currency amounts, including converted figures and per-square-metre quotes.
  const number = String.raw`\d+(?:[.,\s\u00a0\u202f]\d+)*(?:[kKmM](?![\p{L}\p{N}²]))?`;
  const amount = String.raw`${number}(?:\s*[-–]\s*[$€₾₽₺₼]?\s*${number})?`;
  const currency = String.raw`(?:USD|GEL|EUR|RUB|TRY|AZN|დოლარი|დოლარად|ლარი|ლარად|доллар(?:ов|а)?|руб(?:лей|ля)?|dollars?|lari|dolar|manat)`;
  return text.replace(new RegExp(String.raw`[$€₾₽₺₼]\s*${amount}|\b${currency}\s*${amount}|${amount}\s*(?:[$€₾₽₺₼]|${currency})(?![\p{L}])`, "giu"), pick(dict.card.priceOnRequest, locale));
}

const visitorText = (value: Localized): Localized => Object.fromEntries(
  locales.map(locale => [locale, visitorPriceText(pick(value, locale), locale)]),
) as Localized;

export function visitorPlan(plan: UnitPlan, project: Pick<Project, "pricesHidden">): UnitPlan {
  return project.pricesHidden ? { ...plan, priceFromUsd: 0, name: visitorText(plan.name) } : plan;
}

export function visitorProject(project: Project): Project {
  if (!project.pricesHidden) return project;
  return { ...project, priceUsd: 0, pricePerSqmUsd: 0,
    plans: project.plans.map(plan => visitorPlan(plan, project)),
    ...(project.parking ? { parking: { ...project.parking, priceUsd: 0 } } : {}),
    about: visitorText(project.about), highlight: visitorText(project.highlight), imageAlt: visitorText(project.imageAlt),
  };
}

export function visitorAvailability<T extends Availability | null>(board: T, project: Pick<Project, "pricesHidden">): T {
  return (board && project.pricesHidden
    ? { ...board, units: board.units.map((unit: AvailabilityUnit) => ({ ...unit, priceUsd: null })) }
    : board) as T;
}

/** Frozen selection prices are office history, never visitor data, even when
 * the project is gone. Resolve first so live policy also covers notes. */
export function visitorSelectionItems(items: ResolvedItem[], locale: Locale): ResolvedItem[] {
  return items.map(entry => {
    const hidden = entry.state !== "gone" && entry.project.pricesHidden;
    const item = { ...entry.item, snapshot: { ...entry.item.snapshot, priceFromUsd: 0 },
      note: hidden ? visitorPriceText(entry.item.note, locale) : entry.item.note };
    if (entry.state === "gone") return { ...entry, item };
    return { ...entry, item, project: visitorProject(entry.project), plan: visitorPlan(entry.plan, entry.project) };
  });
}

/** Unknown prices belong in every budget, in curated portfolio order. They
 * must not be classified as the cheapest homes or expose their saved band. */
export function matchesPriceBand(project: Pick<Project, "priceUsd" | "pricesHidden">, band: { min: number; max: number }): boolean {
  return Boolean(project.pricesHidden) || project.priceUsd <= 0 || (project.priceUsd >= band.min && project.priceUsd < band.max);
}
