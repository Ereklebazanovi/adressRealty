import { unitTypeLabels, type UnitType } from "@/lib/data";
import { localeMeta, pick, type Locale } from "@/lib/i18n";
import type { LeadChannel, LeadPlacement, LeadStatus } from "@/lib/leads";

/**
 * Admin panel copy — Georgian only, on purpose.
 *
 * The public site is five languages because its audience is five audiences.
 * The panel has one: the brokers in the office. Keeping its strings out of
 * `lib/dictionary.ts` means adding a column to the leads table does not mean
 * commissioning five translations first.
 */

/** The panel speaks Georgian, so localized site values resolve against it. */
const ADMIN_LOCALE: Locale = "ka";

export const ui = {
  brand: "Address Realty",
  panel: "ადმინ-პანელი",

  signIn: "შესვლა",
  signOut: "გასვლა",
  email: "ელ. ფოსტა",
  password: "პაროლი",
  signingIn: "მიმდინარეობს…",
  loginTitle: "ბროკერის პანელი",
  loginBody: "შესვლა მხოლოდ სამუშაო ექაუნთით.",
  checking: "მოწმდება…",

  leads: "ლიდები",
  leadsEmpty: "ლიდები ჯერ არ არის.",
  leadsEmptyFiltered: "ამ სტატუსით ლიდი არ არის.",
  filterAll: "ყველა",
  loading: "იტვირთება…",
  live: "რეალურ დროში",

  colDate: "თარიღი",
  colProject: "პროექტი",
  colUnit: "ბინა",
  colChannel: "არხი",
  colLanguage: "ენა",
  colStatus: "სტატუსი",

  noProject: "—",
  noUnit: "—",
  statusLabel: "სტატუსის შეცვლა",
  savingStatus: "ინახება…",

  settings: "პარამეტრები",
  save: "შენახვა",
  saving: "ინახება…",
  saved: "შენახულია",
  revert: "ცვლილებების გაუქმება",

  settingsRate: "ლარის კურსი",
  settingsRateLabel: "1 USD = ? GEL",
  settingsRateHint:
    "მეორადი ფასის ხაზისთვის. ყველა ფასი დოლარშია; ლარი შეფასებაა და „≈“-ით აღინიშნება.",

  settingsContact: "კონტაქტი",
  settingsPhoneE164: "ტელეფონი — ბმულისთვის",
  settingsPhoneE164Hint: "მხოლოდ ციფრები. აქედან შენდება tel: ბმული.",
  settingsPhoneDisplay: "ტელეფონი — მოკლე",
  settingsPhoneDisplayHint: "რაც ღილაკებზე იწერება.",
  settingsPhoneIntl: "ტელეფონი — საერთაშორისო",
  settingsPhoneIntlHint: "სრული ფორმა, ფუტერისთვის.",
  settingsWhatsapp: "WhatsApp ნომერი",
  settingsWhatsappHint:
    "მხოლოდ ციფრები. ოფისის ნომრისგან განსხვავებული შეიძლება იყოს.",
  settingsEmail: "ელ. ფოსტა",

  settingsPreview: "როგორც ვიზიტორი დაინახავს",
  settingsPropagation:
    "საიტზე ერთ საათში აისახება — ან მაშინვე, ხელახალი deploy-ის შემდეგ.",
  settingsUpdated: "ბოლო ცვლილება",
  settingsLoadError: "პარამეტრების წაკითხვა ვერ მოხერხდა.",
  settingsSaveError: "შენახვა ვერ მოხერხდა. სცადეთ ხელახლა.",
  settingsInvalidRate: "კურსი უნდა იყოს 0.5-დან 20-მდე.",
} as const;

/* ------------------------------- statuses -------------------------------- */

/**
 * Label plus the chip that carries it.
 *
 * Class strings are written out in full rather than composed at runtime,
 * because Tailwind v4 finds classes by scanning source text — a template
 * literal like `bg-${hue}/10` produces nothing in the stylesheet.
 *
 * `new` and `won` are both greens, which is what the brief asked for, so
 * they are separated by weight rather than by hue alone: `won` is terminal
 * and reads heavier, `new` reads fresh and unworked.
 */
export const STATUS_META: Record<
  LeadStatus,
  { label: string; chip: string; dot: string }
> = {
  new: {
    label: "ახალი",
    chip: "border-[#1f7a4d]/30 bg-[#1f7a4d]/10 text-[#1a6b43] dark:border-[#5fd39b]/30 dark:bg-[#5fd39b]/12 dark:text-[#7fe0b0]",
    dot: "bg-[#1f7a4d] dark:bg-[#5fd39b]",
  },
  contacted: {
    label: "დავუკავშირდით",
    chip: "border-[#1f5f9e]/30 bg-[#1f5f9e]/10 text-[#1b5389] dark:border-[#6fb4ee]/30 dark:bg-[#6fb4ee]/12 dark:text-[#8cc6f5]",
    dot: "bg-[#1f5f9e] dark:bg-[#6fb4ee]",
  },
  meeting: {
    label: "შეხვედრა",
    // Amber rather than a true yellow: #ffd400 on ivory is under 2:1.
    chip: "border-[#8a6414]/30 bg-[#8a6414]/10 text-[#7a5811] dark:border-[#e5b64a]/30 dark:bg-[#e5b64a]/12 dark:text-[#eec872]",
    dot: "bg-[#8a6414] dark:bg-[#e5b64a]",
  },
  won: {
    label: "გარიგება",
    chip: "border-[#0f6b52]/45 bg-[#0f6b52]/18 font-medium text-[#0b5641] dark:border-[#4fd6ab]/45 dark:bg-[#4fd6ab]/18 dark:text-[#75e3c2]",
    dot: "bg-[#0f6b52] dark:bg-[#4fd6ab]",
  },
  lost: {
    label: "დაიკარგა",
    chip: "border-rule bg-petrol/[0.05] text-petrol/70",
    dot: "bg-petrol/40",
  },
};

/* -------------------------------- fields --------------------------------- */

export const CHANNEL_LABELS: Record<LeadChannel, string> = {
  whatsapp: "WhatsApp",
  call: "ზარი",
  email: "Email",
};

export const PLACEMENT_LABELS: Record<LeadPlacement, string> = {
  header: "ჰედერი",
  project_card: "პროექტის ბარათი",
  floor_plans: "გეგმარებები",
  enquiry_bar: "ქვედა ზოლი",
  contact_section: "საკონტაქტო სექცია",
  footer: "ფუტერი",
  fab: "მცურავი ღილაკი",
};

/** `channel` is validated at the endpoint, but an old row could predate it. */
export function channelLabel(channel: string) {
  return CHANNEL_LABELS[channel as LeadChannel] ?? channel;
}

export function placementLabel(placement: string) {
  return PLACEMENT_LABELS[placement as LeadPlacement] ?? placement;
}

/**
 * "oneBed" -> "1+1".
 *
 * Reuses the site's own typology labels so the panel and the page can never
 * disagree about what a layout is called. The stored `type` is a plain string
 * — the lead boundary keeps descriptive fields forgiving — so an unrecognised
 * value is shown verbatim instead of blanking the cell.
 */
export function unitLabel(type: string) {
  const field = unitTypeLabels[type as UnitType];
  return field ? pick(field, ADMIN_LOCALE) : type;
}

/** "az" -> "AZ". Unknown codes are shown as-is. */
export function localeLabel(locale: string) {
  return localeMeta[locale as Locale]?.label ?? locale.toUpperCase();
}

/** "17 სექ, 21:42" — short, and the year only when it is not this one. */
export function formatWhen(date: Date | null) {
  if (!date) return "—";
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat("ka-GE", {
    day: "numeric",
    month: "short",
    year: sameYear ? undefined : "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
