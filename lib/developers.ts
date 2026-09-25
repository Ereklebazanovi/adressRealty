import type { Project } from "./data";

/**
 * The developers the home page names as partners, read off the portfolio.
 *
 * This was a hardcoded list of six real companies in `lib/data.ts`, marked
 * "placeholder, confirm before launch" - and the strip it fed says the agency
 * works with each of them "under direct partnership agreements". Nothing tied
 * it to the projects on the site, so it would have gone on asserting six
 * partnerships after every demo project was deleted, and never named a
 * developer the office actually added.
 *
 * Derived now, like the location filter: a developer is named when a
 * published project of theirs is on the site, and disappears with it. The
 * caller passes the public portfolio, so a developer whose only project is
 * VIP stays unnamed - the same as the project.
 *
 * Order is the portfolio's own (the broker's curation), first mention wins.
 * Duplicates are matched ignoring case and spacing, because the field is
 * typed by hand and "Orbi Group" and "ORBI  GROUP" are one company.
 */
export function developersOf(
  projects: readonly Pick<Project, "developer">[],
): string[] {
  const seen = new Map<string, string>();
  for (const { developer } of projects) {
    const name = developer.trim().replace(/\s+/g, " ");
    if (!name) continue;
    const key = name.toUpperCase();
    if (!seen.has(key)) seen.set(key, name);
  }
  return [...seen.values()];
}

/**
 * Below this many, the strip is not shown at all.
 *
 * One or two names under "trusted development partners" reads as an agency
 * that sells for one developer, which is the opposite of the pitch - the
 * point of a broker is choosing across the market. Better no strip than that
 * one, until the portfolio has three.
 */
export const MIN_DEVELOPERS_SHOWN = 3;
