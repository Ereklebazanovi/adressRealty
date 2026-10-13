import { dict } from "./dictionary";
import type { Localized } from "./i18n";

export type ProjectStatus = "construction" | "completed";

/**
 * Who a project is shown to.
 *
 * `vip` is the client's closed tier (Gubi, 2026-09-24): the dearer projects a
 * visiting investor is shown in person, kept off the public site. Off the
 * site means off every list - catalogue, home page, location filter, sitemap -
 * but the project page itself still opens by its URL, because the selection
 * link a broker sends is how a VIP client gets in, and it links there.
 *
 * Unlisted, not secret. `projects` is public-read under the security rules,
 * so the document is one REST call away from anyone who has the site's web
 * key. That is the right trade for "not shown on the site" and the wrong one
 * for "confidential": copy must say the first and never the second, unless
 * the rules change to back it.
 *
 * No client accounts, on purpose. The selection link is the key: an investor
 * in their fifties does not register on a website, they open a WhatsApp link.
 */
export type Visibility = "public" | "vip";

/**
 * A property of one apartment, shown as a chip on its card.
 *
 * Closed and translated, unlike the location and the apartment's own name.
 * A chip is a word the whole portfolio shares and a visitor scans for, so it
 * has to read the same on every card and exist in five languages; letting a
 * broker type one would mean an untranslated word on a page in four of them.
 * The names of the apartments carry everything specific.
 */
export type PlanBadge =
  | "seaView"
  | "cityView"
  | "panoramic"
  | "terrace"
  | "balcony"
  | "duplex"
  | "privateGarden"
  | "highFloor"
  | "corner"
  | "furnished"
  | "installment"
  | "smartHome";

/**
 * The five typology keys projects used to be built from.
 *
 * Not a type the model uses any more — a floor plan carries a name now. It
 * survives as the domain of `legacyUnitTypeLabels`, which is how a document
 * or a lead written before the change is still read correctly.
 */
export type LegacyUnitType =
  | "studio"
  | "oneBed"
  | "twoBed"
  | "threeBed"
  | "penthouse";

export type Amenity =
  | "pool"
  | "parking"
  | "spa"
  | "fitness"
  | "concierge"
  | "security"
  | "lobby"
  | "rooftop"
  | "garden"
  | "commercial";

export type ImageKind =
  | "exterior"
  | "interior"
  | "bedroom"
  | "bathroom"
  | "fitness"
  | "pool"
  | "terrace";

/**
 * Alt text is derived from the project name plus a localized kind label, so a
 * new photo needs no new translations.
 */
export type GalleryImage = { src: string; kind: ImageKind };

/**
 * A drawing or render for particular apartments, chosen on the board by
 * apartment number or by area (see lib/layout-images.ts). `block` limits it
 * to one building ("D-A", or "E" for every E building); `number` is a
 * comma-separated list of apartment numbers, empty to match by area.
 */
export type LayoutImage = { image: string; areaSqm: number | null; block: string; number: string };

/** `null` handover means the building is already delivered. */
export type Handover = { year: number; quarter: number } | null;

/**
 * Prices are held in dollars only.
 *
 * The lari figure used to be stored beside each one at a static ~2.70, which
 * meant two numbers that could disagree and a rate nobody could change
 * without a deploy. It is now derived at the National Bank's rate, with the
 * panel's as the fallback - `useSettings().gel(usd)`, and `lib/fx.ts`.
 */
export type UnitPlan = {
  /**
   * Which apartment this is, for anything that points at it from outside.
   *
   * The array index used to be the only handle, and for a message composed
   * and sent in the same second it still is enough. A link that stays live
   * is different: a broker reorders the rows or deletes one, and every index
   * after it now names a different apartment - so a client would be shown
   * another unit's price with nothing on screen to say so. Minted once when
   * the row is created and never reused. Empty on a row stored before this
   * field existed, until the editor or the import action fills it in.
   */
  id: string;
  /**
   * What the broker calls this apartment.
   *
   * Five languages and free text, because the thing being named is not a
   * member of a set: "Studio with a sea panorama", "Villa type B", "2+1 with
   * a terrace". The five generic keys this replaced could not say any of
   * that, and a project whose stock does not fit them - a villa scheme, a
   * duplex, an apartment sold by its view - had to be described in the prose
   * instead of in the price list.
   */
  name: Localized;
  /** Original board layout, kept when a broker gives the plan a nicer name. */
  boardPlan?: string;
  areaSqm: number;
  priceFromUsd: number;
  /**
   * A real drawing, render or view, uploaded through the panel.
   *
   * Optional, and often empty for a while: a project is listed the week the
   * agency gets the price list and the official drawings arrive later. The
   * card says so rather than showing a placeholder that looks like a plan.
   */
  planImage: string;
  badges: PlanBadge[];
  /**
   * This layout is no longer for sale.
   *
   * Marked rather than deleted, for two readers. A visitor sees what the
   * building sold, which says more about it than a shorter list does. And a
   * link already sent to a client can still say "sold" about the apartment
   * it named, instead of pointing at nothing. A sold row does not count
   * toward the project's "from" figures - see `headlineOf`. For a board-owned
   * layout, this flag means no apartments available, including reserved or
   * unreleased stock; boardPlan distinguishes its neutral availability copy.
   */
  soldOut: boolean;
};

export type Project = {
  slug: string;
  /** Brand names stay in Latin script across every locale. */
  name: string;
  developer: string;
  /**
   * The city, town or resort, written by the broker in five languages.
   *
   * Free text rather than a key, so the portfolio can hold Telavi, Gudauri or
   * a plot in Kakheti the day the agency takes it on. The filter's options
   * are built from the values the published projects carry - see
   * `lib/locations.ts` - so nothing has to be added in code for a new place
   * to become a filterable one.
   */
  location: Localized;
  district: Localized;
  status: ProjectStatus;
  handover: Handover;
  floors: number;
  image: string;
  imageAlt: Localized;
  gallery: GalleryImage[];
  amenities: Amenity[];
  about: Localized;
  plans: UnitPlan[];
  /** Starting price for the smallest unit, in USD. See `UnitPlan`. */
  priceUsd: number;
  pricePerSqmUsd: number;
  /** Office-controlled display policy; stored figures remain intact. */
  pricesHidden?: boolean;
  minAreaSqm: number;
  /** Kept as a display string so it always reads as an estimate. */
  roi: string;
  highlight: Localized;
  /**
   * What the location map is asked to find — coordinates, a street address or
   * a Plus Code, exactly as it would be typed into Google Maps.
   *
   * Not localized: it is a query for a geocoder, not copy, and one answer for
   * every language is the point. Empty is normal and falls back to the
   * district — see `components/project/location-map.tsx`.
   *
   * Optional here and always present on `ProjectDoc`: the six projects in
   * this file are placeholder data awaiting the client's own, and adding six
   * empty strings to rows that are about to be replaced would be noise.
   */
  mapQuery?: string;
  /** See `Visibility`. Optional for the same reason as `mapQuery`: absent is public. */
  visibility?: Visibility;
  /** Versioned public films; VIP media must never use these static paths. */
  motion?: ProjectMotion;
  /** Pictures per apartment area or number; see `LayoutImage`. */
  layoutImages?: LayoutImage[];
  /** The project's parking, when it sells any; see `Parking`. */
  parking?: Parking;
};

export type MotionClip = { src: string; srcSmall: string; poster: string };
export type ProjectFilm = MotionClip & { title: Localized; durationSec: number };
export type ProjectMotion = { loop: MotionClip | null; films: ProjectFilm[] };

/**
 * Parking sold alongside the apartments (Tbilisi Boulevard, 2026-10-01: one
 * price for every space). Three figures, not a board of numbered spaces: the
 * developer prices them alike and the office sells "a space", so a per-space
 * list would be 207 rows for the founders to keep current and nothing for a
 * buyer to choose between. If a project ever prices spaces differently, that
 * is the time for a board.
 *
 * `spaces` is how many the project has, as the developer's plans count them,
 * not how many are left: nobody reports parking sales to the office, and a
 * "left" figure nobody updates is the one that would be wrong. Zero means
 * not stated, for each of the three.
 */
export type Parking = {
  spaces: number;
  areaSqm: number;
  priceUsd: number;
};

const l = (
  az: string,
  tr: string,
  en: string,
  ka: string,
  ru: string,
): Localized => ({ az, tr, en, ka, ru });

/*
 * `getProject(slug)` used to live here and has been removed on purpose.
 *
 * The site reads its showcase from Firestore now; the server-only array in
 * `demo-projects.ts` is the fallback when that read fails. A second lookup helper that
 * silently bypassed the database would be the "two sources of truth" trap
 * with a convenient name. Use `readProjectBySlug` in `lib/firebase/
 * projects-read.ts`, which falls back here on its own.
 */

/* -------------------------------------------------------------------------
   Shared label lookups.

   What is left here is the closed sets only: statuses, amenities, photo
   kinds and the badges on an apartment. Locations and the names of the
   apartments themselves are not among them any more — those are written per
   project, in five languages, by the person who has the price list.
   ------------------------------------------------------------------------- */

export const statusLabels: Record<ProjectStatus, Localized> = {
  construction: dict.statuses.construction,
  completed: dict.statuses.completed,
};

export const planBadgeLabels: Record<PlanBadge, Localized> = {
  seaView: dict.planBadges.seaView,
  cityView: dict.planBadges.cityView,
  panoramic: dict.planBadges.panoramic,
  terrace: dict.planBadges.terrace,
  balcony: dict.planBadges.balcony,
  duplex: dict.planBadges.duplex,
  privateGarden: dict.planBadges.privateGarden,
  highFloor: dict.planBadges.highFloor,
  corner: dict.planBadges.corner,
  furnished: dict.planBadges.furnished,
  installment: dict.planBadges.installment,
  smartHome: dict.planBadges.smartHome,
};

/* -------------------------------------------------------------------------
   Migration lookups.

   Neither of these is read to render a page. They exist because documents
   written before locations and plan names became free text are still in
   Firestore, and because leads recorded then are still in the pipeline. A
   project holding `city: "batumi"` opens in the editor as a real location
   named in five languages, and a lead holding `unit.type: "oneBed"` still
   reads as "1+1" in the panel.

   Both can go once every project has been saved from the panel once and the
   old leads have been worked. See `parseProjectDoc`.
   ------------------------------------------------------------------------- */

export const legacyCityLabels: Record<string, Localized> = {
  tbilisi: dict.legacyCities.tbilisi,
  batumi: dict.legacyCities.batumi,
};

export const legacyUnitTypeLabels: Record<LegacyUnitType, Localized> = {
  studio: dict.legacyUnitTypes.studio,
  oneBed: dict.legacyUnitTypes.oneBed,
  twoBed: dict.legacyUnitTypes.twoBed,
  threeBed: dict.legacyUnitTypes.threeBed,
  penthouse: dict.legacyUnitTypes.penthouse,
};

export const amenityLabels: Record<Amenity, Localized> = {
  pool: dict.amenities.pool,
  parking: dict.amenities.parking,
  spa: dict.amenities.spa,
  fitness: dict.amenities.fitness,
  concierge: dict.amenities.concierge,
  security: dict.amenities.security,
  lobby: dict.amenities.lobby,
  rooftop: dict.amenities.rooftop,
  garden: dict.amenities.garden,
  commercial: dict.amenities.commercial,
};

export const imageKindLabels: Record<ImageKind, Localized> = {
  exterior: dict.imageKinds.exterior,
  interior: dict.imageKinds.interior,
  bedroom: dict.imageKinds.bedroom,
  bathroom: dict.imageKinds.bathroom,
  fitness: dict.imageKinds.fitness,
  pool: dict.imageKinds.pool,
  terrace: dict.imageKinds.terrace,
};

/* ------------------------------- Filters -------------------------------- */

export type FilterOption<T extends string> = {
  value: T;
  label: Localized;
};

export type StatusValue = "all" | ProjectStatus;
export type PriceValue = "all" | "under-100" | "100-200" | "over-200";

/**
 * The first row of the location dropdown.
 *
 * The only part of that control written in code. Everything under it is
 * assembled from the portfolio at render time by `locationOptionsOf` — which
 * is the whole point: a project in Telavi puts Telavi in the filter, and no
 * one has to deploy for it.
 */
export const anyLocationOption: FilterOption<"all"> = {
  value: "all",
  label: dict.filters.anyLocation,
};

export const statusOptions: FilterOption<StatusValue>[] = [
  { value: "all", label: dict.filters.anyStatus },
  { value: "construction", label: dict.statuses.construction },
  { value: "completed", label: dict.statuses.completed },
];

export const priceOptions: (FilterOption<PriceValue> & {
  min: number;
  max: number;
})[] = [
  { value: "all", label: dict.filters.anyBudget, min: 0, max: Infinity },
  { value: "under-100", label: dict.filters.under100, min: 0, max: 100_000 },
  {
    value: "100-200",
    label: dict.filters.between,
    min: 100_000,
    max: 200_000,
  },
  {
    value: "over-200",
    label: dict.filters.over200,
    min: 200_000,
    max: Infinity,
  },
];

/* ------------------------------- Content -------------------------------- */

export const advantages: {
  title: Localized;
  body: Localized;
}[] = [
  {
    title: l(
      "Alıcı üçün 0% komissiya",
      "Alıcı için %0 komisyon",
      "0% commission for the buyer",
      "0% საკომისიო მყიდველისთვის",
      "0% комиссии для покупателя",
    ),
    body: l(
      "Bizim gəlirimiz developer tərəfindən ödənilir. Siz satış ofisində ödəyəcəyiniz məbləğin eynisini ödəyirsiniz - bir manat da artıq deyil.",
      "Bizim gelirimizi geliştirici öder. Satış ofisinde ödeyeceğinizin aynısını ödersiniz - tek kuruş fazlası değil.",
      "Our fee is paid by the developer. You pay exactly what you would pay at the sales office - not a cent more.",
      "ჩვენი ანაზღაურება დეველოპერის მხრიდან მოდის. თქვენ იხდით ზუსტად იმავეს, რასაც გაყიდვების ოფისში გადაიხდიდით - არც ერთი ლარით მეტს.",
      "Наше вознаграждение платит застройщик. Вы платите ровно столько же, сколько в отделе продаж: ни на лари больше.",
    ),
  },
  {
    title: l(
      "Developerdən birbaşa qiymətlər",
      "Geliştiriciden doğrudan fiyatlar",
      "Direct prices from the developer",
      "პირდაპირი ფასები დეველოპერისგან",
      "Прямые цены от застройщика",
    ),
    body: l(
      "Tərəfdaşlıqlarımız bizə ilkin qiymətlərə, açıq satışdan əvvəlki təkliflərə və açıq bazarda yerləşdirilməyən seçilmiş mənzillərə çıxış verir.",
      "İş ortaklıklarımız sayesinde lansman fiyatlarına, halka açık satış öncesi tekliflere ve açık piyasada listelenmeyen seçili dairelere erişebiliyoruz.",
      "Our partnerships give us access to launch prices, offers before the public sales launch and selected units that are not publicly listed.",
      "პარტნიორული შეთანხმებები გვაძლევს წვდომას საწყის ფასებზე, საჯარო გაყიდვების დაწყებამდე არსებულ შეთავაზებებსა და იმ შერჩეულ ბინებზე, რომლებიც ღია ბაზარზე არ ქვეყნდება.",
      "Партнёрские соглашения дают нам доступ к стартовым ценам, предложениям до публичного старта продаж и отдельным объектам, которые не размещаются в открытом доступе.",
    ),
  },
  {
    title: l(
      "Tam hüquqi dəstək",
      "Eksiksiz hukuki destek",
      "Full legal support",
      "სრული იურიდიული მხარდაჭერა",
      "Полная юридическая поддержка",
    ),
    body: l(
      "Alqı-satqı müqaviləsinin yoxlanılması, dövlət reyestrindən çıxarış, xarici investor üçün sənədləşmə və sövdələşmənin tam müşayiəti.",
      "Satış sözleşmesinin incelenmesi, tapu kayıt belgesi, yabancı yatırımcı evrakları ve işlemin baştan sona takibi.",
      "Contract review, an extract from the public registry, foreign-investor paperwork and end-to-end handling of the transaction.",
      "ნასყიდობის ხელშეკრულების შემოწმება, ამონაწერი საჯარო რეესტრიდან, უცხოელი ინვესტორის დოკუმენტაცია და გარიგების სრული თანხლება.",
      "Проверка договора купли-продажи, выписка из публичного реестра, документы для иностранного инвестора и полное сопровождение сделки.",
    ),
  },
  {
    title: l(
      "İnvestisiya potensialının qiymətləndirilməsi",
      "Yatırım potansiyeli analizi",
      "Investment potential assessment",
      "საინვესტიციო პოტენციალის შეფასება",
      "Расчёт инвестиционной привлекательности",
    ),
    body: l(
      "Hər mənzil üzrə kirayə potensialını, proqnozlaşdırılan doluluğu və təxmini geri dönüş müddətini göstəririk - reklam vədləri olmadan.",
      "Her daire için kira potansiyelini, tahmini doluluk oranını ve yaklaşık geri dönüş süresini gösteriyoruz - pazarlama vaatleri olmadan.",
      "For each apartment, we show rental potential, estimated occupancy and an indicative payback period - without marketing promises.",
      "თითოეული ბინისთვის გაჩვენებთ გაქირავების პოტენციალს, მოსალოდნელ დატვირთვას და სავარაუდო ამოღების ვადას - სარეკლამო დაპირებების გარეშე.",
      "По каждой квартире показываем арендный потенциал, прогнозируемую загрузку при аренде и ориентировочный срок окупаемости - без рекламных обещаний.",
    ),
  },
  {
    /*
     * Last rather than first, and deliberately.
     *
     * It is the newest thing the agency offers and the one fewest visitors
     * will be looking for, but for the ones who are it is the reason they
     * read this far — an investor holding USDT has usually been told no
     * somewhere else already.
     */
    title: l(
      "Kriptovalyuta ilə ödəniş qəbul edilir",
      "Kripto ile ödeme kabul ediyoruz",
      "Crypto payments accepted",
      "ანგარიშსწორება კრიპტოვალუტით",
      "Принимаем оплату криптовалютой",
    ),
    body: l(
      "Beynəlxalq investorlar üçün kriptovalyuta ilə ödənişə tam dəstək: USDT və BTC.",
      "Uluslararası yatırımcılar için kripto ödemeye tam destek: USDT ve BTC.",
      "Full support for settling in cryptocurrency for international investors: USDT and BTC.",
      "სრული მხარდაჭერა კრიპტოვალუტით ანგარიშსწორებაზე საერთაშორისო ინვესტორებისთვის: USDT და BTC.",
      "Полная поддержка расчётов в криптовалюте для международных инвесторов: USDT и BTC.",
    ),
  },
];

