import { locales, type Localized } from "./i18n";

/**
 * Locations, as an open set.
 *
 * There used to be a `City` union here — `"tbilisi" | "batumi"` — and every
 * new place the agency sold in was a code change: a member on the type, a row
 * in the label record, an option in the filter, a line in the security rules.
 * The agency works the whole country, so the list was always going to be
 * wrong; Telavi, Gudauri and Kazbegi are not code.
 *
 * A location is now just a five-language name a broker types into the project
 * (`ProjectDoc.location`), and the site's filter is assembled from the names
 * the published portfolio actually uses. Three projects in Tbilisi, Batumi and
 * Telavi produce exactly those three options, with no deploy.
 *
 * What that costs is an identity: two projects both in Batumi must land on the
 * same filter option, and the option needs a value stable enough to put in an
 * advertisement's URL. That is what `locationKey` is for.
 */

/**
 * Georgian and Cyrillic, letter by letter, so a place keyed from any script
 * keys the same.
 *
 * Only the key derivation uses this — nothing on the page is ever transliterated,
 * because the broker's own five spellings are what visitors read. Its value is
 * convergence: "Batumi", "ბათუმი" and "Батуми" all reduce to `batumi`, so a
 * project written only in Georgian still groups with one written in English,
 * and `?location=batumi` means the same thing either way.
 */
const TRANSLITERATION: Record<string, string> = {
  /*
   * Azerbaijani and Turkish letters that survive NFD.
   *
   * Most of the two alphabets' diacritics decompose and lose their marks on
   * their own — ş, ç, ö, ü, ğ all reduce to a bare Latin letter. These two do
   * not: schwa and the dotless i are letters in their own right, not a base
   * plus a mark, so without them "Şəki" keyed as "s-ki" and "Şıxov" as
   * "s-xov". Azerbaijani-speaking buyers are a core part of this audience, so
   * that was a common case, not the edge one.
   */
  ə: "e", ı: "i",
  // Mkhedruli
  ა: "a", ბ: "b", გ: "g", დ: "d", ე: "e", ვ: "v", ზ: "z", თ: "t",
  ი: "i", კ: "k", ლ: "l", მ: "m", ნ: "n", ო: "o", პ: "p", ჟ: "zh",
  რ: "r", ს: "s", ტ: "t", უ: "u", ფ: "p", ქ: "k", ღ: "gh", ყ: "q",
  შ: "sh", ჩ: "ch", ც: "ts", ძ: "dz", წ: "ts", ჭ: "ch", ხ: "kh",
  ჯ: "j", ჰ: "h",
  // Cyrillic. Cased down before the lookup, so only the lowercase row is needed.
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh",
  з: "z", и: "i", й: "i", к: "k", л: "l", м: "m", н: "n", о: "o",
  п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts",
  ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu",
  я: "ya",
};

/**
 * One location name reduced to a URL-safe token.
 *
 * "Yeni Bulvar" -> "yeni-bulvar", "ყაზბეგი" -> "qazbegi", "" -> "".
 */
export function slugifyLocation(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    // Strip combining marks, so "Şəki" survives as "seki" rather than as "ski".
    .replace(/[̀-ͯ]/g, "")
    .replace(/./g, (char) => TRANSLITERATION[char] ?? char)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * The order the key is derived in — the source language first.
 *
 * This used to lead with the Latin spellings, on the reasoning that the key
 * should come from a name a person wrote rather than from a transliteration.
 * That reasoning inverted when Georgian became the language the editor
 * requires: `ka` is now the one a person always writes, and the Latin
 * spellings are the ones a machine may have drafted.
 *
 * Which matters because this key is a *stable identity* — it is the
 * `?location=` in an advertisement's URL. Deriving it from `en` meant that
 * saving a project in Georgian gave it one key, and pressing translate gave
 * it another the moment the English name came back worded differently
 * ("ძველი თბილისი" -> "Old Tbilisi" is a different key from `dzveli-tbilisi`).
 * Taken from `ka`, it is fixed at the first save and nothing later moves it.
 *
 * The transliteration converges for ordinary place names, so the six repo
 * projects key identically either way — checked before the order changed.
 */
const KEY_ORDER = ["ka", "en", "az", "tr", "ru"] as const;

/**
 * The stable identity of a location.
 *
 * This is the filter's value and the `?location=` parameter, so it has to
 * survive a broker rewording the Russian translation. It is derived from the
 * first name there is in `KEY_ORDER` rather than from all five, which is what
 * keeps it from moving when a missing translation is filled in later.
 *
 * Empty for a location with no name at all — such a project cannot be
 * published (see `projectProblems`), so the site never sees one.
 */
export function locationKey(location: Localized): string {
  for (const locale of KEY_ORDER) {
    const key = slugifyLocation(location[locale] ?? "");
    if (key) return key;
  }
  return "";
}

/** One entry in the location filter: a key, and its name in five languages. */
export type LocationOption = { value: string; label: Localized };

/**
 * The distinct locations of a set of projects, most-stocked first.
 *
 * Ordered by how many projects sit in each rather than alphabetically, so the
 * markets the agency actually works lead the dropdown and a single villa in
 * Kazbegi does not open the list. Ties break on the key, so the order is
 * stable between renders and between the server and the client.
 *
 * Names are merged across the projects that share a location: if one project
 * has the Russian spelling and another does not, the option carries it. That
 * is also the repair for a broker who filled four languages on one project
 * and five on the next.
 */
export function locationOptionsOf(
  projects: readonly { location: Localized }[],
): LocationOption[] {
  const groups = new Map<string, { label: Localized; count: number }>();

  for (const project of projects) {
    const key = locationKey(project.location);
    if (!key) continue;

    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, { label: { ...project.location }, count: 1 });
      continue;
    }
    existing.count += 1;
    // First non-empty wins per language: the earliest project in the curated
    // order is the one whose spelling the filter shows.
    for (const locale of locales) {
      if (!existing.label[locale]) {
        existing.label[locale] = project.location[locale];
      }
    }
  }

  return [...groups.entries()]
    .sort(([keyA, a], [keyB, b]) => b.count - a.count || keyA.localeCompare(keyB))
    .map(([value, group]) => ({ value, label: group.label }));
}
