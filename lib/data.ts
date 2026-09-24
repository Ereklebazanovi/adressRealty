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

/** `null` handover means the building is already delivered. */
export type Handover = { year: number; quarter: number } | null;

/**
 * Prices are held in dollars only.
 *
 * The lari figure used to be stored beside each one at a static ~2.70, which
 * meant two numbers that could disagree and a rate nobody could change
 * without a deploy. It is now derived at the live rate from `settings` —
 * `useSettings().gel(usd)`.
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
   * toward the project's "from" figures - see `headlineOf`.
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
};

const l = (
  az: string,
  tr: string,
  en: string,
  ka: string,
  ru: string,
): Localized => ({ az, tr, en, ka, ru });

const U = "https://images.unsplash.com/";

/**
 * Curated showcase — the proposal calls for 4–6 featured projects.
 *
 * Every figure here is placeholder copy for the client demo. Prices, ROI,
 * handover dates and addresses must be confirmed with the client, and the
 * GEL column is a static conversion at ~2.70; the live NBG rate is Phase II.
 */
export const projects: Project[] = [
  {
    slug: "next-address-batumi",
    name: "Next Address Batumi",
    developer: "Orbi Group",
    location: l("Batumi", "Batum", "Batumi", "ბათუმი", "Батуми"),
    district: l(
      "Yeni Bulvar, sahil zolağı",
      "Yeni Bulvar, sahil şeridi",
      "New Boulevard, seafront",
      "ახალი ბულვარი, ზღვისპირა ზოლი",
      "Новый бульвар, первая линия моря",
    ),
    status: "construction",
    handover: { year: 2027, quarter: 4 },
    floors: 34,
    image: `${U}photo-1518005020951-eccb494ad742`,
    imageAlt: l(
      "Əyri fasadlı yaşayış qülləsi",
      "Kavisli cepheli konut kulesi",
      "Residential tower with a curved facade",
      "მოხრილფასადიანი საცხოვრებელი კოშკი",
      "Жилая башня с изогнутым фасадом",
    ),
    gallery: [
      { src: `${U}photo-1518005020951-eccb494ad742`, kind: "exterior" },
      { src: `${U}photo-1600607687939-ce8a6c25118c`, kind: "interior" },
      { src: `${U}photo-1595526114035-0d45ed16cfbf`, kind: "bedroom" },
      { src: `${U}photo-1571902943202-507ec2618e8f`, kind: "fitness" },
      { src: `${U}photo-1584622650111-993a426fbf0a`, kind: "bathroom" },
    ],
    amenities: ["pool", "spa", "fitness", "parking", "concierge", "security"],
    about: l(
      "Sahil zolağında 34 mərtəbəli qüllə: mənzillərin böyük hissəsi dənizə baxır, aşağı mərtəbələrdə hovuz, SPA və fitnes yerləşir. Layihə idarəetmə şirkəti ilə birlikdə satılır - mənzili qısamüddətli icarəyə vermək üçün ayrıca operator axtarmağa ehtiyac yoxdur.",
      "Sahil şeridinde 34 katlı kule: dairelerin büyük bölümü denize bakıyor, alt katlarda havuz, SPA ve fitness yer alıyor. Proje bir yönetim şirketiyle birlikte satılıyor - daireyi kısa dönem kiralamak için ayrıca operatör aramanıza gerek yok.",
      "A 34-storey tower on the seafront: most apartments face the water, with a pool, spa and fitness centre on the lower levels. The project is sold together with a management company, so letting the unit short-term needs no separate operator.",
      "34-სართულიანი კოშკი ზღვისპირა ზოლში: ბინების დიდი ნაწილი ზღვას იყურება, ქვედა სართულებზე აუზი, სპა და ფიტნესია. პროექტი მართვის კომპანიასთან ერთად იყიდება - ბინის მოკლევადიანი გაქირავებისთვის ცალკე ოპერატორის ძებნა საჭირო არ არის.",
      "34-этажная башня на первой линии: большинство квартир смотрит на море, на нижних уровнях бассейн, спа и фитнес. Проект продаётся вместе с управляющей компанией - искать отдельного оператора для краткосрочной аренды не нужно.",
    ),
    plans: [
      {
        id: "a9xb9xj7",
        name: l(
          "Dəniz panoramlı studiya",
          "Deniz panoramalı stüdyo",
          "Studio with a sea panorama",
          "სტუდიო ზღვის პანორამით",
          "Студия с панорамой моря",
        ),
        areaSqm: 38,
        priceFromUsd: 89_000,
        planImage: "",
        badges: ["seaView", "panoramic", "installment"],
        soldOut: false,
      },
      {
        id: "uqcm5h2i",
        name: l(
          "1+1 balkonla",
          "1+1 balkonlu",
          "1+1 with a balcony",
          "1+1 აივნით",
          "1+1 с балконом",
        ),
        areaSqm: 54,
        priceFromUsd: 121_000,
        planImage: "",
        badges: ["seaView", "balcony", "installment"],
        soldOut: false,
      },
      {
        id: "d9kkkmzi",
        name: l(
          "2+1 künc mənzil",
          "2+1 köşe daire",
          "2+1 corner apartment",
          "2+1 კუთხის ბინა",
          "2+1 угловая квартира",
        ),
        areaSqm: 78,
        priceFromUsd: 168_000,
        planImage: "",
        badges: ["seaView", "corner", "panoramic"],
        soldOut: false,
      },
    ],
    priceUsd: 89_000,
    pricePerSqmUsd: 1_450,
    minAreaSqm: 38,
    roi: "~12%",
    highlight: l(
      "Dənizlə birinci xətt · idarəetmə şirkəti · zəmanətli doluluq",
      "Denize sıfır · yönetim şirketi · garantili doluluk",
      "Beachfront · managed rentals · guaranteed occupancy",
      "პირველი ხაზი ზღვასთან · მართვის კომპანია · გარანტირებული დატვირთვა",
      "Первая линия у моря · управляющая компания · гарантированная загрузка",
    ),
  },
  {
    slug: "krtsanisi-luxury-residence",
    name: "Krtsanisi Luxury Residence",
    developer: "Lisi Development",
    location: l("Tbilisi", "Tiflis", "Tbilisi", "თბილისი", "Тбилиси"),
    district: l("Krtsanisi", "Krtsanisi", "Krtsanisi", "კრწანისი", "Крцаниси"),
    status: "construction",
    handover: { year: 2026, quarter: 3 },
    floors: 6,
    image: `${U}photo-1613490493576-7fde63acd811`,
    imageAlt: l(
      "Hovuzlu müasir ağ villa",
      "Havuzlu modern beyaz villa",
      "Modern white villa with a reflecting pool",
      "თანამედროვე თეთრი ვილა აუზით",
      "Современная белая вилла с бассейном",
    ),
    gallery: [
      { src: `${U}photo-1613490493576-7fde63acd811`, kind: "exterior" },
      { src: `${U}photo-1600585154340-be6161a56a0c`, kind: "exterior" },
      { src: `${U}photo-1600210492486-724fe5c67fb0`, kind: "interior" },
      { src: `${U}photo-1595526114035-0d45ed16cfbf`, kind: "bedroom" },
    ],
    amenities: ["garden", "parking", "security", "concierge", "pool"],
    about: l(
      "Diplomatik rayonda qapalı ərazidə alçaqmərtəbəli klub evi. Hər blokda az sayda mənzil var, aşağı mərtəbələrdə isə şəxsi həyətlər. Mərkəzə on beş dəqiqə, amma küçə səs-küyü olmadan.",
      "Diplomatik bölgede kapalı sitede az katlı kulüp evi. Her blokta az sayıda daire, alt katlarda ise özel bahçeler bulunuyor. Merkeze on beş dakika, ancak sokak gürültüsü olmadan.",
      "A low-rise club house on gated grounds in the diplomatic quarter. Each block holds only a handful of apartments, and the ground floors come with private gardens. Fifteen minutes from the centre, without the street noise.",
      "დაბალსართულიანი კლუბური სახლი დახურულ ტერიტორიაზე, სადიპლომატო უბანში. თითოეულ კორპუსში მცირე რაოდენობის ბინაა, ქვედა სართულებზე კი კერძო ეზოები. ცენტრამდე თხუთმეტი წუთი, ქუჩის ხმაურის გარეშე.",
      "Малоэтажный клубный дом на закрытой территории в дипломатическом районе. В каждом блоке немного квартир, а на нижних этажах - частные дворы. Пятнадцать минут до центра, но без уличного шума.",
    ),
    plans: [
      {
        id: "bgnsrga3",
        name: l(
          "2+1 şəxsi həyətlə",
          "2+1 özel bahçeli",
          "2+1 with a private garden",
          "2+1 კერძო ეზოთი",
          "2+1 с собственным двором",
        ),
        areaSqm: 92,
        priceFromUsd: 165_000,
        planImage: "",
        badges: ["privateGarden", "terrace"],
        soldOut: false,
      },
      {
        id: "4euyfjdx",
        name: l(
          "3+1 terasa ilə",
          "3+1 teraslı",
          "3+1 with a terrace",
          "3+1 ტერასით",
          "3+1 с террасой",
        ),
        areaSqm: 128,
        priceFromUsd: 232_000,
        planImage: "",
        badges: ["terrace", "cityView"],
        soldOut: false,
      },
      {
        id: "ygqujhcr",
        name: l(
          "Dupleks pentxaus",
          "Dubleks çatı katı",
          "Duplex penthouse",
          "დუპლექსი პენტჰაუსი",
          "Дуплекс-пентхаус",
        ),
        areaSqm: 186,
        priceFromUsd: 358_000,
        planImage: "",
        badges: ["duplex", "terrace", "cityView", "highFloor"],
        soldOut: false,
      },
    ],
    priceUsd: 165_000,
    pricePerSqmUsd: 1_890,
    minAreaSqm: 92,
    roi: "~9.5%",
    highlight: l(
      "Qapalı ərazi · şəxsi həyət · diplomatik rayon",
      "Kapalı site · özel bahçe · diplomatik bölge",
      "Gated grounds · private garden · diplomatic quarter",
      "დახურული ტერიტორია · კერძო ეზო · სადიპლომატო უბანი",
      "Закрытая территория · частный двор · дипломатический район",
    ),
  },
  {
    slug: "vake-signature",
    name: "Vake Signature",
    developer: "Archi",
    location: l("Tbilisi", "Tiflis", "Tbilisi", "თბილისი", "Тбилиси"),
    district: l(
      "Vake, Çavçavadze prospekti",
      "Vake, Chavchavadze Caddesi",
      "Vake, Chavchavadze Avenue",
      "ვაკე, ჭავჭავაძის გამზირი",
      "Ваке, проспект Чавчавадзе",
    ),
    status: "completed",
    handover: null,
    floors: 12,
    image: `${U}photo-1600607687939-ce8a6c25118c`,
    imageAlt: l(
      "İşıqlı müasir qonaq otağı və terasa çıxış",
      "Aydınlık modern oturma odası ve terasa açılan kapı",
      "Light-filled contemporary living room opening onto a terrace",
      "სინათლით სავსე თანამედროვე მისაღები ტერასით",
      "Светлая современная гостиная с выходом на террасу",
    ),
    gallery: [
      { src: `${U}photo-1600607687939-ce8a6c25118c`, kind: "interior" },
      { src: `${U}photo-1600210492486-724fe5c67fb0`, kind: "interior" },
      { src: `${U}photo-1584622650111-993a426fbf0a`, kind: "bathroom" },
      { src: `${U}photo-1595526114035-0d45ed16cfbf`, kind: "bedroom" },
    ],
    amenities: ["parking", "concierge", "security", "lobby", "commercial"],
    about: l(
      "Tbilisinin ən bahalı rayonunun mərkəzində təhvil verilmiş bina. Mənzilləri həm ağ karkas, həm də tam təmirlə götürmək olar, infrastruktur isə artıq işləyir - köçmək üçün gözləmək lazım deyil.",
      "Tiflis'in en pahalı semtinin merkezinde teslim edilmiş bina. Daireler hem kaba inşaat hem de tam tadilatlı alınabiliyor, altyapı ise hâlihazırda çalışıyor - taşınmak için beklemek gerekmiyor.",
      "A delivered building in the heart of Tbilisi's most expensive district. Apartments come either as a white box or fully finished, and the infrastructure already works - there is nothing to wait for before moving in.",
      "ჩაბარებული კორპუსი თბილისის ყველაზე ძვირადღირებული უბნის ცენტრში. ბინების აღება შესაძლებელია როგორც თეთრი კარკასით, ისე სრული რემონტით, ინფრასტრუქტურა კი უკვე მუშაობს - შესვლისთვის ლოდინი არ სჭირდება.",
      "Сданный дом в сердце самого дорогого района Тбилиси. Квартиры можно взять как в белом каркасе, так и с полным ремонтом, а инфраструктура уже работает - ждать заселения не нужно.",
    ),
    plans: [
      {
        id: "dpburtgv",
        name: l(
          "1+1 tam təmirli",
          "1+1 tam yapılı",
          "1+1, fully fitted",
          "1+1 სრული რემონტით",
          "1+1 с полной отделкой",
        ),
        areaSqm: 68,
        priceFromUsd: 210_000,
        planImage: "",
        badges: ["furnished", "cityView"],
        soldOut: false,
      },
      {
        id: "sbd9si8i",
        name: l(
          "2+1 panoram şüşələnmə ilə",
          "2+1 panoramik cepheli",
          "2+1 with panoramic glazing",
          "2+1 პანორამული მინით",
          "2+1 с панорамным остеклением",
        ),
        areaSqm: 96,
        priceFromUsd: 289_000,
        planImage: "",
        badges: ["panoramic", "cityView", "smartHome"],
        soldOut: false,
      },
      {
        id: "3adk6htk",
        name: l(
          "3+1 yuxarı mərtəbədə",
          "3+1 üst katta",
          "3+1 on an upper floor",
          "3+1 ზედა სართულზე",
          "3+1 на верхнем этаже",
        ),
        areaSqm: 134,
        priceFromUsd: 398_000,
        planImage: "",
        badges: ["highFloor", "terrace", "smartHome"],
        soldOut: false,
      },
    ],
    priceUsd: 210_000,
    pricePerSqmUsd: 2_350,
    minAreaSqm: 68,
    roi: "~8%",
    highlight: l(
      "Ağ karkas və tam təmir · hazır infrastruktur",
      "Kaba inşaat ve tam tadilat seçeneği · hazır altyapı",
      "White-box or fully finished · established infrastructure",
      "თეთრი კარკასი და სრული რემონტი · მზა ინფრასტრუქტურა",
      "Белый каркас и полный ремонт · готовая инфраструктура",
    ),
  },
  {
    slug: "batumi-marine-residence",
    name: "Batumi Marine Residence",
    developer: "Axis",
    location: l("Batumi", "Batum", "Batumi", "ბათუმი", "Батуми"),
    district: l(
      "Köhnə Bulvar",
      "Eski Bulvar",
      "Old Boulevard",
      "ძველი ბულვარი",
      "Старый бульвар",
    ),
    status: "construction",
    handover: { year: 2028, quarter: 2 },
    floors: 22,
    image: `${U}photo-1493397212122-2b85dda8106b`,
    imageAlt: l(
      "Dalğavari perforasiyalı fasad detalı",
      "Dalgalı perfore cephe detayı",
      "Detail of a wave-like perforated facade",
      "ტალღოვანი პერფორირებული ფასადის დეტალი",
      "Фрагмент волнистого перфорированного фасада",
    ),
    gallery: [
      { src: `${U}photo-1493397212122-2b85dda8106b`, kind: "exterior" },
      { src: `${U}photo-1580587771525-78b9dba3b914`, kind: "pool" },
      { src: `${U}photo-1571902943202-507ec2618e8f`, kind: "fitness" },
      { src: `${U}photo-1584622650111-993a426fbf0a`, kind: "bathroom" },
    ],
    amenities: ["pool", "fitness", "rooftop", "parking", "security", "commercial"],
    about: l(
      "Kompakt formatlar üzərində qurulmuş layihə: studiyalar və birotaqlılar qısamüddətli icarə üçün ən yaxşı doluluq göstəricisi verir. Bulvara üç yüz metr, damüstü terasa isə bütün il açıqdır.",
      "Kompakt formatlar üzerine kurulu bir proje: stüdyolar ve bir artı birler kısa dönem kiralamada en iyi doluluğu veriyor. Bulvara üç yüz metre, çatı terası ise yıl boyu açık.",
      "A project built around compact formats: studios and one-bedrooms deliver the strongest short-let occupancy. Three hundred metres to the boulevard, with a rooftop terrace open all year.",
      "კომპაქტურ ფორმატებზე აგებული პროექტი: სტუდიოები და ერთსაძინებლიანები საუკეთესო დატვირთვას იძლევა მოკლევადიან გაქირავებაზე. ბულვარამდე სამასი მეტრი, სახურავის ტერასა კი მთელი წელი ღიაა.",
      "Проект, построенный вокруг компактных форматов: студии и однокомнатные дают лучшую загрузку в краткосрочной аренде. Триста метров до бульвара, а терраса на крыше открыта круглый год.",
    ),
    plans: [
      {
        id: "r3tac3uv",
        name: l(
          "Kompakt studiya, icarə üçün",
          "Kiralık için kompakt stüdyo",
          "Compact studio, built to let",
          "კომპაქტური სტუდიო გასაქირავებლად",
          "Компактная студия под аренду",
        ),
        areaSqm: 29,
        priceFromUsd: 72_000,
        planImage: "",
        badges: ["furnished", "installment"],
        soldOut: false,
      },
      {
        id: "t8c4sgwq",
        name: l(
          "1+1 dəniz mənzərəsi ilə",
          "1+1 deniz manzaralı",
          "1+1 with a sea view",
          "1+1 ზღვის ხედით",
          "1+1 с видом на море",
        ),
        areaSqm: 46,
        priceFromUsd: 104_000,
        planImage: "",
        badges: ["seaView", "balcony", "installment"],
        soldOut: false,
      },
    ],
    priceUsd: 72_000,
    pricePerSqmUsd: 1_290,
    minAreaSqm: 29,
    roi: "~13%",
    highlight: l(
      "Qısamüddətli icarə üçün optimal · bulvara 300 m · hovuz və SPA",
      "Kısa dönem kiralama için ideal · bulvara 300 m · havuz ve SPA",
      "Built for short-let yield · 300 m to the boulevard · pool and spa",
      "მოკლევადიანი გაქირავებისთვის იდეალური · 300 მ ბულვარამდე · აუზი და სპა",
      "Идеален под краткосрочную аренду · 300 м до бульвара · бассейн и спа",
    ),
  },
  {
    slug: "saburtalo-park-avenue",
    name: "Saburtalo Park Avenue",
    developer: "M2",
    location: l("Tbilisi", "Tiflis", "Tbilisi", "თბილისი", "Тбилиси"),
    district: l(
      "Saburtalo, Vaja-Pşavela",
      "Saburtalo, Vaja-Pshavela",
      "Saburtalo, Vazha-Pshavela",
      "საბურთალო, ვაჟა-ფშაველა",
      "Сабуртало, Ваджа-Пшавела",
    ),
    status: "construction",
    handover: { year: 2027, quarter: 1 },
    floors: 18,
    image: `${U}photo-1600573472550-8090b5e0745e`,
    imageAlt: l(
      "Hovuzlu həyətə açılan panoramik şüşə",
      "Havuzlu avluya açılan panoramik cam",
      "Panoramic glazing opening onto a pool courtyard",
      "პანორამული მინა აუზიან ეზოზე",
      "Панорамное остекление с выходом во двор с бассейном",
    ),
    gallery: [
      { src: `${U}photo-1600573472550-8090b5e0745e`, kind: "interior" },
      { src: `${U}photo-1600596542815-ffad4c1539a9`, kind: "pool" },
      { src: `${U}photo-1600210492486-724fe5c67fb0`, kind: "interior" },
      { src: `${U}photo-1595526114035-0d45ed16cfbf`, kind: "bedroom" },
    ],
    amenities: ["pool", "fitness", "garden", "parking", "security", "commercial"],
    about: l(
      "Biznes rayonunun mərkəzində, metroya piyada məsafədə. Bu, uzunmüddətli icarə üçün ən sabit seqmentdir: ətrafda ofislər, universitetlər və klinikalar var, ona görə kirayəçi axtarışı uzun çəkmir.",
      "İş merkezi bölgesinin ortasında, metroya yürüme mesafesinde. Uzun dönem kiralama için en istikrarlı segment: çevrede ofisler, üniversiteler ve klinikler var, bu yüzden kiracı aramak uzun sürmüyor.",
      "In the middle of the business district, walking distance from the metro. This is the steadiest segment for long-term rental: offices, universities and clinics are all nearby, so tenants do not take long to find.",
      "ბიზნეს-უბნის ცენტრში, მეტროსთან ფეხით სავალ მანძილზე. ეს ყველაზე სტაბილური სეგმენტია გრძელვადიანი გაქირავებისთვის: გარშემო ოფისები, უნივერსიტეტები და კლინიკებია, ამიტომ მოიჯარის ძებნა დიდხანს არ გრძელდება.",
      "В центре делового района, в пешей доступности от метро. Это самый стабильный сегмент для долгосрочной аренды: вокруг офисы, университеты и клиники, поэтому арендатор находится быстро.",
    ),
    plans: [
      {
        id: "jqdvgpi7",
        name: l(
          "1+1 parka baxan",
          "1+1 parka bakan",
          "1+1 facing the park",
          "1+1 პარკის ხედით",
          "1+1 с видом на парк",
        ),
        areaSqm: 54,
        priceFromUsd: 118_000,
        planImage: "",
        badges: ["balcony", "installment"],
        soldOut: false,
      },
      {
        id: "y5iejtyd",
        name: l(
          "2+1 ailə üçün",
          "2+1 aile için",
          "2+1 for a family",
          "2+1 ოჯახისთვის",
          "2+1 для семьи",
        ),
        areaSqm: 76,
        priceFromUsd: 159_000,
        planImage: "",
        badges: ["balcony", "cityView", "installment"],
        soldOut: false,
      },
      {
        id: "i788xetr",
        name: l(
          "3+1 künc mənzil",
          "3+1 köşe daire",
          "3+1 corner apartment",
          "3+1 კუთხის ბინა",
          "3+1 угловая квартира",
        ),
        areaSqm: 104,
        priceFromUsd: 214_000,
        planImage: "",
        badges: ["corner", "cityView", "highFloor"],
        soldOut: false,
      },
    ],
    priceUsd: 118_000,
    pricePerSqmUsd: 1_620,
    minAreaSqm: 54,
    roi: "~10%",
    highlight: l(
      "Metroya yaxın · biznes rayonu · yeraltı parkinq",
      "Metroya yakın · iş merkezi bölgesi · yeraltı otopark",
      "Steps from the metro · business district · underground parking",
      "მეტროსთან ახლოს · ბიზნეს-უბანი · მიწისქვეშა პარკინგი",
      "Рядом с метро · деловой район · подземный паркинг",
    ),
  },
  {
    slug: "lisi-lake-villas",
    name: "Lisi Lake Villas",
    developer: "Dirsi",
    location: l("Tbilisi", "Tiflis", "Tbilisi", "თბილისი", "Тбилиси"),
    district: l("Lisi gölü", "Lisi Gölü", "Lisi Lake", "ლისის ტბა", "Озеро Лиси"),
    status: "completed",
    handover: null,
    floors: 3,
    image: `${U}photo-1512917774080-9991f1c4c750`,
    imageAlt: l(
      "Hovuzlu və terasalı müasir villa",
      "Havuzlu ve teraslı modern villa",
      "Modern villa with a pool and terrace",
      "თანამედროვე ვილა აუზითა და ტერასით",
      "Современная вилла с бассейном и террасой",
    ),
    gallery: [
      { src: `${U}photo-1512917774080-9991f1c4c750`, kind: "exterior" },
      { src: `${U}photo-1600585154340-be6161a56a0c`, kind: "exterior" },
      { src: `${U}photo-1580587771525-78b9dba3b914`, kind: "pool" },
      { src: `${U}photo-1600210492486-724fe5c67fb0`, kind: "interior" },
    ],
    amenities: ["pool", "garden", "parking", "security", "rooftop"],
    about: l(
      "Göl yaxınlığında qapalı icmada ayrıca villalar. Hər evin öz torpaq sahəsi və şəhərə panoram mənzərəsi var. Bu, icarə gəliri üçün deyil, yaşamaq və kapitalı saxlamaq üçün seqmentdir.",
      "Göl yakınında kapalı bir toplulukta müstakil villalar. Her evin kendi arsası ve şehre panoramik manzarası var. Bu, kira getirisi için değil, oturmak ve sermayeyi korumak için bir segment.",
      "Detached villas in a closed community by the lake. Each house has its own plot and a panoramic view over the city. This is a segment for living and preserving capital rather than for rental yield.",
      "ცალკე მდგომი ვილები დახურულ თემში, ტბასთან. თითოეულ სახლს აქვს საკუთარი ნაკვეთი და პანორამული ხედი ქალაქზე. ეს სეგმენტი საიჯარო შემოსავლისთვის კი არა, საცხოვრებლად და კაპიტალის შესანარჩუნებლადაა.",
      "Отдельно стоящие виллы в закрытом сообществе у озера. У каждого дома свой участок и панорамный вид на город. Это сегмент для жизни и сохранения капитала, а не для арендной доходности.",
    ),
    plans: [
      {
        id: "5yrigg7v",
        name: l(
          "Villa, tip A",
          "Villa, tip A",
          "Villa, type A",
          "ვილა, ტიპი A",
          "Вилла, тип A",
        ),
        areaSqm: 165,
        priceFromUsd: 340_000,
        planImage: "",
        badges: ["privateGarden", "cityView", "terrace"],
        soldOut: false,
      },
      {
        id: "msbszyjd",
        name: l(
          "Villa, tip B - göl mənzərəsi",
          "Villa, tip B - göl manzaralı",
          "Villa, type B, facing the lake",
          "ვილა, ტიპი B - ტბის ხედით",
          "Вилла, тип B, с видом на озеро",
        ),
        areaSqm: 240,
        priceFromUsd: 495_000,
        planImage: "",
        badges: ["privateGarden", "panoramic", "duplex", "terrace"],
        soldOut: false,
      },
    ],
    priceUsd: 340_000,
    pricePerSqmUsd: 2_100,
    minAreaSqm: 165,
    roi: "~7.5%",
    highlight: l(
      "Şəxsi torpaq sahəsi · panoram mənzərə · qapalı icma",
      "Özel arsa · panoramik manzara · kapalı topluluk",
      "Private plot · panoramic view · closed community",
      "კერძო მიწის ნაკვეთი · პანორამული ხედი · დახურული თემი",
      "Частный участок · панорамный вид · закрытое сообщество",
    ),
  },
];

/*
 * `getProject(slug)` used to live here and has been removed on purpose.
 *
 * The site reads its showcase from Firestore now; this array is the fallback
 * for when that read fails or comes back empty. A second lookup helper that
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

export type AdvantageIcon = "percent" | "tag" | "scale" | "chart" | "crypto";

export const advantages: {
  icon: AdvantageIcon;
  title: Localized;
  body: Localized;
}[] = [
  {
    icon: "percent",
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
    icon: "tag",
    title: l(
      "Developerdən birbaşa qiymətlər",
      "Geliştiriciden doğrudan fiyatlar",
      "Direct prices from the developer",
      "პირდაპირი ფასები დეველოპერისგან",
      "Прямые цены от застройщика",
    ),
    body: l(
      "Tərəfdaşlıq müqavilələri bizə start qiymətlərinə, qapalı satış mərhələlərinə və açıq bazara çıxmayan obyektlərə çıxış verir.",
      "İş ortaklığı sözleşmeleri bize başlangıç fiyatlarına, kapalı satış etaplarına ve açık piyasaya çıkmayan birimlere erişim sağlar.",
      "Partnership agreements give us access to launch pricing, closed sales phases and units that never reach the open market.",
      "პარტნიორული ხელშეკრულებები გვაძლევს წვდომას სტარტ-ფასებზე, დახურულ ეტაპებზე და ისეთ ბინებზე, რომლებიც ღია ბაზარზე არ გამოდის.",
      "Партнёрские соглашения дают нам доступ к стартовым ценам, закрытым этапам продаж и квартирам, которые не выходят на открытый рынок.",
    ),
  },
  {
    icon: "scale",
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
    icon: "chart",
    title: l(
      "İnvestisiyanın real hesablaması",
      "Yatırımın gerçek hesabı",
      "An honest investment calculation",
      "ინვესტიციის რეალური გათვლა",
      "Реальный расчёт инвестиции",
    ),
    body: l(
      "Hər obyekt üzrə icarə potensialını, doluluq ssenarilərini və geri qaytarılma müddətini göstəririk - reklam vədlərini yox.",
      "Her birim için kira potansiyelini, doluluk senaryolarını ve geri dönüş süresini gösteririz - reklam vaatlerini değil.",
      "For every unit we show the rental potential, occupancy scenarios and payback period - not marketing promises.",
      "თითოეულ ბინაზე გიჩვენებთ საიჯარო პოტენციალს, დატვირთვის სცენარებს და უკუგების ვადას - არა სარეკლამო დაპირებებს.",
      "По каждой квартире показываем арендный потенциал, сценарии загрузки и срок окупаемости - а не рекламные обещания.",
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
    icon: "crypto",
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

export const metrics: { value: string; label: Localized }[] = [
  {
    value: "0%",
    label: l(
      "alıcı üçün komissiya",
      "alıcı için komisyon",
      "commission for the buyer",
      "საკომისიო მყიდველისთვის",
      "комиссия для покупателя",
    ),
  },
  {
    value: "12+",
    label: l(
      "tərəfdaş developer",
      "iş ortağı geliştirici",
      "partner developers",
      "პარტნიორი დეველოპერი",
      "партнёров-застройщиков",
    ),
  },
  {
    value: "150+",
    label: l(
      "portfeldə seçilmiş obyekt",
      "portföyde seçkin birim",
      "curated units in the portfolio",
      "შერჩეული ბინა პორტფელში",
      "отобранных квартир в портфеле",
    ),
  },
  {
    /*
     * This slot used to read "2 · cities: Tbilisi and Batumi", which was the
     * one figure on the page that made the agency smaller than it is. It also
     * aged badly: the moment a chalet in Gudauri or a plot in Kakheti joins
     * the portfolio, the number is wrong.
     *
     * Legal cover is the better claim for the slot. It is the thing a foreign
     * buyer is actually nervous about, it is what the agency is paid for, and
     * it does not change when the map does.
     */
    value: "100%",
    label: l(
      "hüquqi müdafiə və təmiz sənəd",
      "hukuki koruma ve temiz tapu",
      "legal protection and clean title",
      "იურიდიული დაცვა და სისუფთავე",
      "юридическая защита и чистота сделки",
    ),
  },
];

/**
 * Placeholder partner wordmarks for the demo. Confirm every name with the
 * client before the public launch — the strip asserts a business relationship.
 */
export const developers = [
  "ORBI GROUP",
  "ARCHI",
  "LISI DEVELOPMENT",
  "M2",
  "AXIS",
  "DIRSI",
] as const;
