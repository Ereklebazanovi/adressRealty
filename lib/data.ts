import { dict } from "./dictionary";
import type { Localized } from "./i18n";

export type City = "tbilisi" | "batumi";
export type ProjectStatus = "construction" | "completed";
export type UnitType =
  | "studio"
  | "oneBed"
  | "twoBed"
  | "threeBed"
  | "penthouse";

/** `null` handover means the building is already delivered. */
export type Handover = { year: number; quarter: number } | null;

export type Project = {
  slug: string;
  /** Brand names stay in Latin script across every locale. */
  name: string;
  developer: string;
  city: City;
  district: Localized;
  status: ProjectStatus;
  handover: Handover;
  image: string;
  imageAlt: Localized;
  /** Starting price for the smallest unit. */
  priceUsd: number;
  priceGel: number;
  pricePerSqmUsd: number;
  minAreaSqm: number;
  /** Kept as a display string so it always reads as an estimate. */
  roi: string;
  unitTypes: UnitType[];
  highlight: Localized;
};

const l = (
  az: string,
  tr: string,
  en: string,
  ka: string,
  ru: string,
): Localized => ({ az, tr, en, ka, ru });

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
    city: "batumi",
    district: l(
      "Yeni Bulvar, sahil zolağı",
      "Yeni Bulvar, sahil şeridi",
      "New Boulevard, seafront",
      "ახალი ბულვარი, ზღვისპირა ზოლი",
      "Новый бульвар, первая линия моря",
    ),
    status: "construction",
    handover: { year: 2027, quarter: 4 },
    image: "https://images.unsplash.com/photo-1518005020951-eccb494ad742",
    imageAlt: l(
      "Əyri fasadlı yaşayış qülləsi",
      "Kavisli cepheli konut kulesi",
      "Residential tower with a curved facade",
      "მოხრილფასადიანი საცხოვრებელი კოშკი",
      "Жилая башня с изогнутым фасадом",
    ),
    priceUsd: 89_000,
    priceGel: 240_300,
    pricePerSqmUsd: 1_450,
    minAreaSqm: 38,
    roi: "~12%",
    unitTypes: ["studio", "oneBed", "twoBed"],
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
    city: "tbilisi",
    district: l(
      "Krtsanisi",
      "Krtsanisi",
      "Krtsanisi",
      "კრწანისი",
      "Крцаниси",
    ),
    status: "construction",
    handover: { year: 2026, quarter: 3 },
    image: "https://images.unsplash.com/photo-1613490493576-7fde63acd811",
    imageAlt: l(
      "Hovuzlu müasir ağ villa",
      "Havuzlu modern beyaz villa",
      "Modern white villa with a reflecting pool",
      "თანამედროვე თეთრი ვილა აუზით",
      "Современная белая вилла с бассейном",
    ),
    priceUsd: 165_000,
    priceGel: 445_500,
    pricePerSqmUsd: 1_890,
    minAreaSqm: 92,
    roi: "~9.5%",
    unitTypes: ["twoBed", "threeBed", "penthouse"],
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
    city: "tbilisi",
    district: l(
      "Vake, Çavçavadze prospekti",
      "Vake, Chavchavadze Caddesi",
      "Vake, Chavchavadze Avenue",
      "ვაკე, ჭავჭავაძის გამზირი",
      "Ваке, проспект Чавчавадзе",
    ),
    status: "completed",
    handover: null,
    image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c",
    imageAlt: l(
      "İşıqlı müasir qonaq otağı və terasa çıxış",
      "Aydınlık modern oturma odası ve terasa açılan kapı",
      "Light-filled contemporary living room opening onto a terrace",
      "სინათლით სავსე თანამედროვე მისაღები ტერასით",
      "Светлая современная гостиная с выходом на террасу",
    ),
    priceUsd: 210_000,
    priceGel: 567_000,
    pricePerSqmUsd: 2_350,
    minAreaSqm: 68,
    roi: "~8%",
    unitTypes: ["oneBed", "twoBed", "threeBed"],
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
    city: "batumi",
    district: l(
      "Köhnə Bulvar",
      "Eski Bulvar",
      "Old Boulevard",
      "ძველი ბულვარი",
      "Старый бульвар",
    ),
    status: "construction",
    handover: { year: 2028, quarter: 2 },
    image: "https://images.unsplash.com/photo-1493397212122-2b85dda8106b",
    imageAlt: l(
      "Dalğavari perforasiyalı fasad detalı",
      "Dalgalı perfore cephe detayı",
      "Detail of a wave-like perforated facade",
      "ტალღოვანი პერფორირებული ფასადის დეტალი",
      "Фрагмент волнистого перфорированного фасада",
    ),
    priceUsd: 72_000,
    priceGel: 194_400,
    pricePerSqmUsd: 1_290,
    minAreaSqm: 29,
    roi: "~13%",
    unitTypes: ["studio", "oneBed"],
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
    city: "tbilisi",
    district: l(
      "Saburtalo, Vaja-Pşavela",
      "Saburtalo, Vaja-Pshavela",
      "Saburtalo, Vazha-Pshavela",
      "საბურთალო, ვაჟა-ფშაველა",
      "Сабуртало, Ваджа-Пшавела",
    ),
    status: "construction",
    handover: { year: 2027, quarter: 1 },
    image: "https://images.unsplash.com/photo-1600573472550-8090b5e0745e",
    imageAlt: l(
      "Hovuzlu həyətə açılan panoramik şüşə",
      "Havuzlu avluya açılan panoramik cam",
      "Panoramic glazing opening onto a pool courtyard",
      "პანორამული მინა აუზიან ეზოზე",
      "Панорамное остекление с выходом во двор с бассейном",
    ),
    priceUsd: 118_000,
    priceGel: 318_600,
    pricePerSqmUsd: 1_620,
    minAreaSqm: 54,
    roi: "~10%",
    unitTypes: ["oneBed", "twoBed", "threeBed"],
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
    city: "tbilisi",
    district: l(
      "Lisi gölü",
      "Lisi Gölü",
      "Lisi Lake",
      "ლისის ტბა",
      "Озеро Лиси",
    ),
    status: "completed",
    handover: null,
    image: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750",
    imageAlt: l(
      "Hovuzlu və terasalı müasir villa",
      "Havuzlu ve teraslı modern villa",
      "Modern villa with a pool and terrace",
      "თანამედროვე ვილა აუზითა და ტერასით",
      "Современная вилла с бассейном и террасой",
    ),
    priceUsd: 340_000,
    priceGel: 918_000,
    pricePerSqmUsd: 2_100,
    minAreaSqm: 165,
    roi: "~7.5%",
    unitTypes: ["threeBed", "penthouse"],
    highlight: l(
      "Şəxsi torpaq sahəsi · panoram mənzərə · qapalı icma",
      "Özel arsa · panoramik manzara · kapalı topluluk",
      "Private plot · panoramic view · closed community",
      "კერძო მიწის ნაკვეთი · პანორამული ხედი · დახურული თემი",
      "Частный участок · панорамный вид · закрытое сообщество",
    ),
  },
];

/* -------------------------------------------------------------------------
   Shared label lookups. Cities, statuses and unit types repeat across
   projects, so they are translated once here instead of per project.
   ------------------------------------------------------------------------- */

export const cityLabels: Record<City, Localized> = {
  tbilisi: dict.cities.tbilisi,
  batumi: dict.cities.batumi,
};

export const statusLabels: Record<ProjectStatus, Localized> = {
  construction: dict.statuses.construction,
  completed: dict.statuses.completed,
};

export const unitTypeLabels: Record<UnitType, Localized> = {
  studio: dict.unitTypes.studio,
  oneBed: dict.unitTypes.oneBed,
  twoBed: dict.unitTypes.twoBed,
  threeBed: dict.unitTypes.threeBed,
  penthouse: dict.unitTypes.penthouse,
};

/* ------------------------------- Filters -------------------------------- */

export type FilterOption<T extends string> = {
  value: T;
  label: Localized;
};

export type CityValue = "all" | City;
export type StatusValue = "all" | ProjectStatus;
export type PriceValue = "all" | "under-100" | "100-200" | "over-200";

export const cityOptions: FilterOption<CityValue>[] = [
  { value: "all", label: dict.filters.anyCity },
  { value: "tbilisi", label: dict.cities.tbilisi },
  { value: "batumi", label: dict.cities.batumi },
];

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

export type AdvantageIcon = "percent" | "tag" | "scale" | "chart";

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
      "Bizim gəlirimiz developer tərəfindən ödənilir. Siz satış ofisində ödəyəcəyiniz məbləğin eynisini ödəyirsiniz — bir manat da artıq deyil.",
      "Bizim gelirimizi geliştirici öder. Satış ofisinde ödeyeceğinizin aynısını ödersiniz — tek kuruş fazlası değil.",
      "Our fee is paid by the developer. You pay exactly what you would pay at the sales office — not a cent more.",
      "ჩვენი ანაზღაურება დეველოპერის მხრიდან მოდის. თქვენ იხდით ზუსტად იმავეს, რასაც გაყიდვების ოფისში გადაიხდიდით — არც ერთი ლარით მეტს.",
      "Наше вознаграждение платит застройщик. Вы платите ровно столько же, сколько в отделе продаж, — ни на лари больше.",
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
      "პარტნიორული ხელშეკრულებები გვაძლევს წვდომას სტარტ-ფასებზე, დახურულ ეტაპებზე და ისეთ ლოტებზე, რომლებიც ღია ბაზარზე არ გამოდის.",
      "Партнёрские соглашения дают нам доступ к стартовым ценам, закрытым этапам продаж и лотам, которые не выходят на открытый рынок.",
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
      "Hər obyekt üzrə icarə potensialını, doluluq ssenarilərini və geri qaytarılma müddətini göstəririk — reklam vədlərini yox.",
      "Her birim için kira potansiyelini, doluluk senaryolarını ve geri dönüş süresini gösteririz — reklam vaatlerini değil.",
      "For every unit we show the rental potential, occupancy scenarios and payback period — not marketing promises.",
      "თითოეულ ლოტზე გიჩვენებთ საიჯარო პოტენციალს, დატვირთვის სცენარებს და უკუგების ვადას — არა სარეკლამო დაპირებებს.",
      "По каждому лоту показываем арендный потенциал, сценарии загрузки и срок окупаемости — а не рекламные обещания.",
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
      "შერჩეული ლოტი პორტფელში",
      "отобранных лотов в портфеле",
    ),
  },
  {
    value: "2",
    label: l(
      "şəhər — Tbilisi və Batumi",
      "şehir — Tiflis ve Batum",
      "cities — Tbilisi and Batumi",
      "ქალაქი — თბილისი და ბათუმი",
      "города — Тбилиси и Батуми",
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
