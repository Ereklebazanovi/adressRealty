import type { Locale } from "./i18n";

/**
 * Phone numbers, as the four markets this agency actually sells to write them.
 *
 * The problem this solves is one mistake, made constantly and invisibly: a
 * Georgian broker types `555353820`, which is a complete and correct number
 * *in Georgia*, and it is stored as an international number missing its first
 * three digits. Nothing looks wrong - it is nine plausible digits - and the
 * `wa.me` link it builds opens a chat with nobody. The same applies to a
 * visitor in Baku typing `50 123 45 67`.
 *
 * A free-text field with "include the country code" written under it does not
 * fix this, because the person typing is not being careless: they are writing
 * the number the way they know it. So the country stops being something to
 * remember and becomes something to pick, and the national part is checked
 * against what that country's numbers actually look like.
 *
 * Deliberately not libphonenumber. That library is 200KB+ to be right about
 * 240 countries; this agency sells to four, and the whole of what it needs is
 * below. The cost of being wrong about a country nobody calls is an unchecked
 * number, which is where every number was before this existed.
 */

export type PhoneCountry = {
  /** ISO 3166-1 alpha-2, and the stable id stored nowhere - see `dial`. */
  code: string;
  /** Dial prefix, digits only. */
  dial: string;
  /** Rendered in the picker. A flag reads faster than a name at 12px. */
  flag: string;
  /** Georgian, like the rest of the panel. */
  label: string;
  /**
   * How many digits follow the prefix.
   *
   * A range rather than a number where the country has both older and newer
   * formats. This is what catches the missing prefix: nine digits is a whole
   * Georgian number, so `995` + nine is right and a bare nine is not.
   */
  digits: [min: number, max: number];
  /** An example in the national form, shown as the input's placeholder. */
  sample: string;
};

/**
 * The list, and its order is the point.
 *
 * Georgia first because the office is in Tbilisi and most numbers typed into
 * this panel are local. Then the three markets the site advertises into, by
 * size. Then a short tail of places this audience actually also lives -
 * Georgian property is bought from Dubai and Tel Aviv often enough to be
 * worth four more lines, and a country that is missing is a number that
 * cannot be entered at all.
 *
 * Kazakhstan is deliberately absent: it shares `+7` with Russia, so a picker
 * offering both would be offering a choice that changes nothing.
 */
export const PHONE_COUNTRIES: PhoneCountry[] = [
  { code: "GE", dial: "995", flag: "🇬🇪", label: "საქართველო", digits: [9, 9], sample: "555 12 34 56" },
  { code: "AZ", dial: "994", flag: "🇦🇿", label: "აზერბაიჯანი", digits: [9, 9], sample: "50 123 45 67" },
  { code: "TR", dial: "90", flag: "🇹🇷", label: "თურქეთი", digits: [10, 10], sample: "532 123 45 67" },
  { code: "RU", dial: "7", flag: "🇷🇺", label: "რუსეთი", digits: [10, 10], sample: "912 345 67 89" },
  { code: "UA", dial: "380", flag: "🇺🇦", label: "უკრაინა", digits: [9, 9], sample: "67 123 45 67" },
  { code: "AE", dial: "971", flag: "🇦🇪", label: "არაბთა გაერთიანებული საამიროები", digits: [8, 9], sample: "50 123 4567" },
  { code: "IL", dial: "972", flag: "🇮🇱", label: "ისრაელი", digits: [8, 9], sample: "50 123 4567" },
  { code: "AM", dial: "374", flag: "🇦🇲", label: "სომხეთი", digits: [8, 8], sample: "77 123456" },
];

/** Georgia, and the fallback for anything that cannot be matched. */
export const DEFAULT_COUNTRY = PHONE_COUNTRIES[0];

/**
 * Where a visitor reading in this language most likely is.
 *
 * A guess, and only ever a starting value for a picker the visitor can
 * change - which is what makes guessing acceptable here and not acceptable
 * for a contact's language, where nothing on screen would reveal the guess.
 * `en` and `ka` both resolve to Georgia: the English site is read by people
 * already looking at Georgian property, not by people in Britain.
 */
export function countryForLocale(locale: Locale): PhoneCountry {
  const byLocale: Record<Locale, string> = {
    az: "AZ",
    tr: "TR",
    ru: "RU",
    ka: "GE",
    en: "GE",
  };
  return (
    PHONE_COUNTRIES.find((row) => row.code === byLocale[locale]) ??
    DEFAULT_COUNTRY
  );
}

export function findCountry(code: string): PhoneCountry {
  return PHONE_COUNTRIES.find((row) => row.code === code) ?? DEFAULT_COUNTRY;
}

/** Everything a person legitimately puts between digits. */
export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

/**
 * Whether the national part is a whole number for this country.
 *
 * Length only. A stricter check - Georgian mobiles start `5`, Turkish ones
 * `5` after the trunk zero - would reject the landlines and the new ranges
 * that appear every few years, and a rejected number is a lost client. The
 * length is what catches the mistake that actually happens.
 */
export function isNationalComplete(
  national: string,
  country: PhoneCountry,
): boolean {
  const n = digitsOnly(national).length;
  return n >= country.digits[0] && n <= country.digits[1];
}

/** Country prefix plus national part, digits only. The stored form. */
export function toE164(national: string, country: PhoneCountry): string {
  return `${country.dial}${digitsOnly(national)}`;
}

/**
 * Split a stored number back into a country and the rest, for editing.
 *
 * Longest prefix wins, which is what keeps `+995` from being read as `+9`
 * — no dial code in the list is a prefix of another except by length, so
 * sorting by length and taking the first match is exact rather than lucky.
 *
 * A number whose prefix matches nothing comes back under the default country
 * with the whole thing as the national part. That is the honest reading of a
 * number saved before this existed: it is wrong, and showing it wrong in the
 * field is how somebody notices and fixes it.
 */
export function splitE164(stored: string): {
  country: PhoneCountry;
  national: string;
  /**
   * Whether a dial code was actually found.
   *
   * `false` means the number is not in international form at all - almost
   * always one saved before the picker existed, missing its country. The
   * country handed back is then a *guess for the editor to start on*, and
   * callers must not print it as though it were stored. `formatE164` does
   * not.
   */
  matched: boolean;
} {
  const digits = digitsOnly(stored);
  if (!digits) {
    return { country: DEFAULT_COUNTRY, national: "", matched: false };
  }

  const byLongestDial = [...PHONE_COUNTRIES].sort(
    (a, b) => b.dial.length - a.dial.length,
  );

  for (const country of byLongestDial) {
    if (!digits.startsWith(country.dial)) continue;
    const national = digits.slice(country.dial.length);
    // A prefix match with the wrong number of digits after it is not this
    // country's number — `995` at the front of a ten-digit Russian mobile is
    // a coincidence, not a Georgian number.
    if (isNationalComplete(national, country)) {
      return { country, national, matched: true };
    }
  }

  return { country: DEFAULT_COUNTRY, national: digits, matched: false };
}

/**
 * How a national number of each length is written where it is used.
 *
 * A table rather than an algorithm, because these are conventions and not
 * arithmetic: nine digits in Georgia are read `555 12 34 56` and ten in
 * Turkey `532 111 22 33`, and no rule derives one from the other. Twelve
 * unbroken digits is a string nobody can check against a business card,
 * which is the only reason this function exists.
 */
const GROUPING: Record<number, number[]> = {
  8: [2, 3, 3],
  9: [3, 2, 2, 2],
  10: [3, 3, 2, 2],
};

/** `+995 555 12 34 56` from `995555123456`, for reading rather than storing. */
export function formatE164(stored: string): string {
  const { country, national, matched } = splitE164(stored);

  /*
   * A number with no recognised country code is printed exactly as it is
   * held, and this is the important line in the file.
   *
   * These are the numbers saved before the picker existed - a bare
   * `555353820` that cannot be dialled. Printing it as "+995 555 12 34 56"
   * because Georgia is the default would dress a broken record up as a
   * working one, and nobody would ever find it. Shown raw, it is visibly
   * short and visibly wrong.
   */
  if (!matched) return `+${digitsOnly(stored)}`;

  const pattern = GROUPING[national.length];
  if (!pattern) return `+${country.dial} ${national}`;

  const groups: string[] = [];
  let at = 0;
  for (const size of pattern) {
    groups.push(national.slice(at, at + size));
    at += size;
  }
  if (at < national.length) groups.push(national.slice(at));

  return `+${country.dial} ${groups.join(" ")}`;
}
