import {
  amenityLabels,
  imageKindLabels,
  legacyUnitTypeLabels,
  planBadgeLabels,
  statusLabels,
  type Amenity,
  type ImageKind,
  type LegacyUnitType,
  type PlanBadge,
  type ProjectStatus,
} from "@/lib/data";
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

  noProject: "-",
  noUnit: "-",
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
  settingsPhoneE164: "ტელეფონი (ბმულისთვის)",
  settingsPhoneE164Hint: "მხოლოდ ციფრები. აქედან შენდება tel: ბმული.",
  settingsPhoneDisplay: "ტელეფონი (მოკლე)",
  settingsPhoneDisplayHint: "რაც ღილაკებზე იწერება.",
  settingsPhoneIntl: "ტელეფონი (საერთაშორისო)",
  settingsPhoneIntlHint: "სრული ფორმა, ფუტერისთვის.",
  settingsPhoneAlt: "მეორე ნომერი",
  settingsPhoneAltHint:
    "არასავალდებულო. ფუტერში ჩნდება მთავარის ქვემოთ; ცარიელი = ხაზი ქრება.",
  settingsWhatsapp: "WhatsApp ნომერი",
  settingsWhatsappHint:
    "მხოლოდ ციფრები. ოფისის ნომრისგან განსხვავებული შეიძლება იყოს.",
  settingsEmail: "ელ. ფოსტა",

  settingsPreview: "როგორც ვიზიტორი დაინახავს",
  settingsPropagation:
    "საიტზე ერთ საათში აისახება - ან მაშინვე, ხელახალი deploy-ის შემდეგ.",
  settingsUpdated: "ბოლო ცვლილება",
  settingsLoadError: "პარამეტრების წაკითხვა ვერ მოხერხდა.",
  settingsSaveError: "შენახვა ვერ მოხერხდა. სცადეთ ხელახლა.",
  settingsInvalidRate: "კურსი უნდა იყოს 0.5-დან 20-მდე.",

  /* ------------------------------ projects ------------------------------- */

  projects: "პროექტები",
  projectNew: "ახალი პროექტი",
  projectsEmpty: "პროექტები ჯერ არ არის.",
  projectsImport: "იმპორტი და რიგის აღდგენა",
  projectsImportHint:
    "lib/data.ts-ის ნაკლული პროექტები ჩაიწერება და ნაკლული რიგი აღდგება. ტექსტებს არსებულ პროექტებში არ ეხება.",
  projectsImported: "დაიმპორტდა",
  projectsImportedNone: "ყველა პროექტი უკვე ბაზაშია.",
  projectsImportError: "იმპორტი ვერ მოხერხდა.",
  projectsBackfilled: "რიგი აღდგა",
  siteRefreshed: "საიტი განახლდა",
  siteRefreshFailed: "შენახულია, მაგრამ საიტის ქეში ვერ განახლდა - ერთ საათში თვითონ განახლდება.",

  projectsParallel:
    "საიტი ახლა ამ კოლექციიდან იკითხება. lib/data.ts დარჩა fallback-ად: თუ წაკითხვა ჩავარდა ან კოლექცია ცარიელია, საიტი repo-ს პროექტებს აჩვენებს.",

  colName: "პროექტი",
  colLocation: "ლოკაცია",
  colPlans: "ბინები",
  colLanguages: "ენები",
  colUpdated: "განახლდა",

  projectIdentity: "იდენტობა",
  projectFacts: "ფაქტები",
  projectContent: "ტექსტები",
  projectPlansHeading: "ბინები და გეგმარებები",
  projectAmenities: "ინფრასტრუქტურა",
  projectGallery: "გალერეა",

  fieldSlug: "მისამართი (slug)",
  fieldSlugHint: "URL-ის სეგმენტი. შექმნის შემდეგ აღარ იცვლება.",
  fieldSlugLocked: "slug აღარ იცვლება - URL-ებს და SEO-ს გატეხავდა.",
  fieldSlugTaken: "ეს slug უკვე დაკავებულია.",
  fieldSlugInvalid: "მხოლოდ პატარა ლათინური ასოები, ციფრები და ტირე.",
  fieldOrder: "რიგი",
  fieldOrderHint:
    "ჩვენების რიგი მთავარ გვერდზე, ზრდადობით. ათეულებით - რომ ორ პროექტს შორის ჩასმა ნუმერაციის გადაკეთებას არ საჭიროებდეს.",
  fieldName: "სახელი",
  fieldNameHint: "ლათინურად ყველა ენაზე - ბრენდის სახელი არ ითარგმნება.",
  fieldDeveloper: "დეველოპერი",
  fieldLocation: "ლოკაცია (აზერბაიჯანულად)",
  fieldLocationHint:
    "ქალაქი, დაბა ან კურორტი - თბილისი, ბათუმი, თელავი, ყაზბეგი, რაც გნებავთ. სიაში არჩევა ავსებს ხუთივე ენას; ახალი ლოკაციის დანარჩენი ენები „ტექსტებში“ იწერება.",
  fieldLocationExisting: "უკვე გამოყენებული ლოკაციები",
  fieldLocationNew: "ახალი ლოკაცია",
  fieldStatus: "სტატუსი",
  fieldFloors: "სართული",
  fieldHandover: "ჩაბარება",
  fieldHandoverDelivered: "ჩაბარებულია",
  fieldHandoverYear: "წელი",
  fieldHandoverQuarter: "კვარტალი",
  fieldPricePerSqm: "კვ.მ ფასი (USD)",
  fieldPricePerSqmHint:
    "შენობის საბაზრო მაჩვენებელი. არ გამოითვლება ფასი/ფართობიდან.",
  fieldRoi: "ROI",
  fieldRoiHint: "ტექსტი და არა რიცხვი - მაგ. „8-10%“.",
  fieldMapQuery: "რუკის მისამართი",
  fieldMapQueryHint:
    "კოორდინატები, მისამართი ან Plus Code - ისე, როგორც Google Maps-ში ჩაწერდით. ცარიელი = რუკა უბანს აჩვენებს და გვერდი ამას ღიად წერს.",
  fieldImage: "მთავარი სურათი (URL)",

  planName: "ბინის სახელი",
  planNameHint:
    "რასაც თქვენ არქმევთ: „სტუდიო ზღვის პანორამით“, „ვილა ტიპი B“, „2+1 ტერასით“.",
  planArea: "ფართობი (m²)",
  planPrice: "ფასიდან (USD)",
  planImage: "ნახაზი ან რენდერი",
  planBadges: "მახასიათებლები",
  planAdd: "ბინის დამატება",
  planEmpty: "ბინები ჯერ არ არის.",
  planNumber: "ბინა",
  planLocaleNote:
    "სახელები ენაზეა მიბმული. აირჩიეთ ენა და შეავსეთ ყველა ბინა, მერე გადადით შემდეგზე - აზერბაიჯანული სავალდებულოა.",

  galleryAdd: "სურათის დამატება",
  galleryEmpty: "გალერეა ცარიელია.",
  galleryImage: "სურათი",
  galleryKind: "რა არის სურათზე",
  galleryOrderNote:
    "პირველი სურათი გალერეაში დიდად ჩნდება, დანარჩენი - ბადეში. რიგი ისეა, როგორც აქ.",

  uploadChoose: "ფაილის არჩევა",
  uploadChooseMany: "ფაილების არჩევა",
  uploadReplace: "შეცვლა",
  uploadHint: "აირჩიე ფაილი ან ჩააგდე აქ · JPG, PNG, WebP, AVIF · მაქს. 10MB",
  uploadFailed: "ატვირთვა ვერ მოხერხდა. სცადეთ ხელახლა.",
  uploadNetwork: "ქსელთან კავშირი გაწყდა ატვირთვის დროს.",
  uploadNoAccess: "ამ ექაუნთს ატვირთვის უფლება არ აქვს.",
  uploadNoSession: "სესია ამოიწურა. გამოდი და თავიდან შედი.",
  uploadNotConfigured:
    "Cloudinary არაკონფიგურირებულია - გარემოს ცვლადები აკლია.",

  amenityOrderNote: "გვერდზე ამ რიგით გამოჩნდება:",
  amenityNone: "ჯერ არჩეული არ არის.",

  derivedHeading: "გამოითვლება ავტომატურად",
  derivedFromPlans: "ბინებიდან",
  derivedPrice: "საწყისი ფასი",
  derivedMinArea: "მინ. ფართობი",
  derivedTypes: "ბინები",

  remove: "წაშლა",
  deleteProject: "პროექტის წაშლა",
  deleteConfirm: "ნამდვილად წაიშალოს? ამის დაბრუნება ვერ მოხდება.",
  deleteYes: "ვშლი",
  cancel: "გაუქმება",
  back: "უკან",

  publishable: "გამოსაქვეყნებლად მზადაა",
  notPublishable: "შესავსებია",
  projectLoadError: "პროექტის წაკითხვა ვერ მოხერხდა.",
  projectNotFound: "ასეთი პროექტი არ არსებობს.",
  projectSaveError: "შენახვა ვერ მოხერხდა. სცადეთ ხელახლა.",
  projectDeleteError: "წაშლა ვერ მოხერხდა.",
  requiredAz: "სავალდებულოა მხოლოდ აზერბაიჯანული - დანარჩენს fallback ჯაჭვი ფარავს.",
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
  // The only channel where the visitor is waiting to be called back rather
  // than having already opened a conversation themselves.
  form: "ფორმა",
};

export const PLACEMENT_LABELS: Record<LeadPlacement, string> = {
  header: "ჰედერი",
  project_card: "პროექტის ბარათი",
  floor_plans: "გეგმარებები",
  enquiry_bar: "ქვედა ზოლი",
  contact_section: "საკონტაქტო სექცია",
  footer: "ფუტერი",
  fab: "მცურავი ღილაკი",
  // Worth reading as a warning in the table, not just as a source: it means
  // a link the office is still sending out no longer resolves.
  not_found: "გატეხილი ბმული (404)",
  // The one placement that asks the office for dates rather than for a price:
  // the visitor is proposing to fly in. Read it as the hottest row in the table.
  tour_booking: "ტურის ჯავშანი",
};

/** `channel` is validated at the endpoint, but an old row could predate it. */
export function channelLabel(channel: string) {
  return CHANNEL_LABELS[channel as LeadChannel] ?? channel;
}

export function placementLabel(placement: string) {
  return PLACEMENT_LABELS[placement as LeadPlacement] ?? placement;
}

/**
 * What one apartment is called, in the leads table.
 *
 * Almost always passes its argument straight through: the stored value is the
 * name the broker wrote, already resolved for the visitor's language. The
 * lookup is for the leads recorded before that was true, which hold one of
 * the five old typology keys — "oneBed" reads as "1+1" rather than as
 * "oneBed", which is what keeps the pipeline's history legible.
 */
export function unitLabel(name: string) {
  const legacy = legacyUnitTypeLabels[name as LegacyUnitType];
  return legacy ? pick(legacy, ADMIN_LOCALE) : name;
}

/**
 * The site's own labels, resolved into Georgian for the panel.
 *
 * Reusing `lib/data.ts`'s records rather than retyping the words means the
 * editor cannot end up calling a thing something the site does not.
 */
export function statusLabel(status: string) {
  const field = statusLabels[status as ProjectStatus];
  return field ? pick(field, ADMIN_LOCALE) : status;
}

export function amenityLabel(amenity: string) {
  const field = amenityLabels[amenity as Amenity];
  return field ? pick(field, ADMIN_LOCALE) : amenity;
}

export function imageKindLabel(kind: string) {
  const field = imageKindLabels[kind as ImageKind];
  return field ? pick(field, ADMIN_LOCALE) : kind;
}

export function planBadgeLabel(badge: string) {
  const field = planBadgeLabels[badge as PlanBadge];
  return field ? pick(field, ADMIN_LOCALE) : badge;
}

/** "Azərbaycan", "Türkçe" — a language named in its own words. */
export function localeEndonym(locale: string) {
  return localeMeta[locale as Locale]?.endonym ?? locale;
}

/** "az" -> "AZ". Unknown codes are shown as-is. */
export function localeLabel(locale: string) {
  return localeMeta[locale as Locale]?.label ?? locale.toUpperCase();
}

/** "17 სექ, 21:42" — short, and the year only when it is not this one. */
export function formatWhen(date: Date | null) {
  if (!date) return "-";
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat("ka-GE", {
    day: "numeric",
    month: "short",
    year: sameYear ? undefined : "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
