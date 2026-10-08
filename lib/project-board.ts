import type { Availability, AvailabilityUnit } from "./availability";
import type { UnitPlan } from "./data";
import { locales, pick, sourceLocale } from "./i18n";
import { parseLocalized, type ProjectDoc } from "./projects";

/**
 * The board owns quantities; stored plans own presentation and stable links.
 * Derive on every read, never write summaries back from a sale: two documents
 * updated separately can disagree, and a broker saving old copy can undo it.
 * Reserved, sold and unreleased apartments are not offers. Unknown prices
 * do not become $0 offers. `soldOut` on a board group means none available,
 * not proof of sale; presentation uses the neutral boardPlan label.
 */
const key = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");

function idFor(name: string): string {
  // Deterministic before the first editor save, independent of row ordering.
  let hash = BigInt("14695981039346656037");
  for (const char of key(name)) hash = BigInt.asUintN(64, (hash ^ BigInt(char.codePointAt(0)!)) * BigInt("1099511628211"));
  return (hash % BigInt(36 ** 8)).toString(36).padStart(8, "0");
}

export function plansFromBoard(stored: readonly UnitPlan[], units: readonly AvailabilityUnit[]): UnitPlan[] {
  const groups = new Map<string, { name: string; units: AvailabilityUnit[] }>();
  for (const unit of units) {
    const name = unit.plan.trim() || "ბინები";
    const group = groups.get(key(name)) ?? { name, units: [] };
    group.units.push(unit);
    groups.set(key(name), group);
  }
  const used = new Set<UnitPlan>();
  const plans = [...groups.values()].map(({ name, units: group }): UnitPlan => {
    const previous = stored.find((plan) => !used.has(plan) && (plan.boardPlan
      ? key(plan.boardPlan) === key(name)
      : locales.some((locale) => key(pick(plan.name, locale)) === key(name))));
    if (previous) used.add(previous);
    const available = group.filter((unit) => unit.status === "available");
    const prices = available.flatMap((unit) => unit.priceUsd === null ? [] : [unit.priceUsd]);
    return {
      id: previous?.id || idFor(name),
      name: previous?.name ?? parseLocalized({ [sourceLocale]: name }),
      boardPlan: name,
      areaSqm: Math.min(...(available.length ? available : group).map((unit) => unit.areaSqm)),
      priceFromUsd: prices.length ? Math.min(...prices) : 0,
      planImage: previous?.planImage ?? "",
      badges: previous?.badges ?? [],
      soldOut: available.length === 0,
    };
  });
  // Keep old ids reachable after a source layout disappears or is renamed.
  const order = new Map(stored.map((plan, index) => [plan.id, index]));
  return [...plans, ...stored.filter((plan) => !used.has(plan)).map((plan) => ({
    ...plan, boardPlan: plan.boardPlan || pick(plan.name, sourceLocale), soldOut: true, priceFromUsd: 0,
  }))].sort((a, b) => (order.get(a.id) ?? stored.length) - (order.get(b.id) ?? stored.length));
}

export function projectWithBoard(doc: ProjectDoc, board: Availability | null): ProjectDoc {
  return board ? { ...doc, plans: plansFromBoard(doc.plans, board.units) } : doc;
}
