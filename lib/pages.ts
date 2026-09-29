import { advantages } from "./data";
import { dict } from "./dictionary";
import { locales, sourceLocale, type Localized } from "./i18n";

/**
 * Page content the office edits in the panel - `pages/{id}` in Firestore.
 *
 * ## Why this exists, against the old "copy stays in the repo" line
 *
 * Asked for on 2026-09-27: the partners change what the agency offers faster
 * than a developer can be booked, and they do not yet know the final wording
 * themselves. So the words on a page that sells something - VIP first, then
 * the About and Why Georgia pages - are data now. Interface text (buttons,
 * form labels, error messages) stays in `lib/dictionary.ts`: it has to be
 * right in five languages at once, and there is nothing to gain from a
 * broker being able to rename "Send".
 *
 * ## Why a fixed shape per page and not free blocks
 *
 * Each page has a known set of fields - a title, a lead, a list of benefits -
 * and the design is drawn around them. A block builder would let the page be
 * anything, which on a site whose buyers are fifty-year-old investors judging
 * whether this agency is serious, mostly means letting it look assembled.
 * The cost is that a new kind of section needs a developer.
 *
 * ## Why a missing document is not an empty page
 *
 * Every field falls back to the copy written here, field by field, like
 * `parseSettings` falls back to `DEFAULT_SETTINGS`. A page nobody has saved
 * yet, a field the panel did not write, a malformed list: each renders the
 * repo's words instead of a hole. The panel opens on the same defaults, so
 * the first save stores exactly what the site was already showing.
 */

export type LocalizedBlock = { title: Localized; body: Localized };

export const PAGE_LIMITS = {
  short: 160,
  long: 900,
  blockTitle: 120,
  blockBody: 600,
  maxBlocks: 8,
} as const;

const t = (az: string, tr: string, en: string, ka: string, ru: string): Localized => ({
  az,
  tr,
  en,
  ka,
  ru,
});

/* ---------------------------------- VIP ---------------------------------- */

export type VipPageContent = {
  eyebrow: Localized;
  title: Localized;
  lead: Localized;
  benefits: LocalizedBlock[];
  collectionTitle: Localized;
  collectionLead: Localized;
  accessTitle: Localized;
  accessLead: Localized;
  steps: LocalizedBlock[];
};

/**
 * The first version of the VIP page, written 2026-09-27.
 *
 * Every claim is one Gubi made about the service himself (a personal manager
 * like a private banker, first access to pre-sales and invite-only
 * presentations, projects kept off the site; Batumi first, the whole
 * country covered). No price and no period: those are agreed on the phone,
 * which the page says, and which the steps are built around - a visitor is
 * told the terms before anyone is asked to transfer anything.
 */
export const DEFAULT_VIP_PAGE: VipPageContent = {
  eyebrow: t("Adress Realty VIP", "Adress Realty VIP", "Adress Realty VIP", "Adress Realty VIP", "Adress Realty VIP"),
  title: t(
    "Açıq bazara çıxmayan layihələrə giriş",
    "Açık piyasaya çıkmayan projelere erişim",
    "Access to projects that never reach the open market",
    "წვდომა პროექტებზე, რომლებიც ღია ბაზარზე არ გამოდის",
    "Доступ к проектам, которые не выходят на открытый рынок",
  ),
  lead: t(
    "İnvestorlar üçün şəxsi üzvlük: fərdi menecer, ilkin satışlara və qapalı təqdimatlara ilk giriş, saytda dərc olunmayan layihələr. Diqqət Batumidədir, kolleksiya isə bütün Gürcüstanı əhatə edir.",
    "Yatırımcılar için özel üyelik: kişisel yönetici, ön satışlara ve kapalı sunumlara ilk erişim, sitede yayınlanmayan projeler. Odak Batum, koleksiyon ise tüm Gürcistan'ı kapsıyor.",
    "A private membership for investors: a personal manager, first access to pre-sales and closed presentations, and projects that are not listed on the site. The focus is Batumi, and the collection covers the whole of Georgia.",
    "პირადი წევრობა ინვესტორებისთვის: პერსონალური მენეჯერი, პირველი წვდომა წინასწარ გაყიდვებსა და დახურულ პრეზენტაციებზე, და პროექტები, რომლებიც საიტზე არ ქვეყნდება. აქცენტი ბათუმზეა, კოლექცია კი მთელ საქართველოს მოიცავს.",
    "Закрытое членство для инвесторов: персональный менеджер, первый доступ к предпродажам и закрытым презентациям и проекты, которые не публикуются на сайте. В фокусе Батуми, а коллекция охватывает всю Грузию.",
  ),
  benefits: [
    {
      title: t("Fərdi menecer", "Kişisel yönetici", "A personal manager", "პერსონალური მენეჯერი", "Персональный менеджер"),
      body: t(
        "Məqsədlərinizi və büdcənizi bilən bir nəfər: yalnız dəyərli təklifləri gətirir və hər alışda yanınızda olur.",
        "Hedeflerinizi ve bütçenizi bilen tek bir kişi: yalnızca zamanınıza değer teklifleri getirir ve her alımda yanınızdadır.",
        "One person who knows your goals and budget, brings you only the offers worth your time and stays with you through every purchase.",
        "ერთი ადამიანი, რომელმაც იცის თქვენი მიზნები და ბიუჯეტი, მოგიტანთ მხოლოდ ღირებულ შეთავაზებებს და ყოველ შენაძენზე გვერდით გიდგათ.",
        "Один человек, который знает ваши цели и бюджет, приносит только стоящие предложения и сопровождает каждую покупку.",
      ),
    },
    {
      title: t("İlkin satışlara ilk giriş", "Ön satışlara ilk erişim", "First access to pre-sales", "პირველი წვდომა წინასწარ გაყიდვებზე", "Первый доступ к предпродажам"),
      body: t(
        "Layihə bazara elan edilməzdən əvvəl start qiymətləri və erkən mərhələlər.",
        "Proje piyasaya duyurulmadan önce başlangıç fiyatları ve erken etaplar.",
        "Launch prices and early phases, before a project is announced to the market.",
        "სტარტ-ფასები და ადრეული ეტაპები, სანამ პროექტი ბაზარზე გამოცხადდება.",
        "Стартовые цены и ранние этапы, пока проект ещё не объявлен на рынке.",
      ),
    },
    {
      title: t("Saytda dərc olunmayan layihələr", "Sitede yayınlanmayan projeler", "Projects not listed on the site", "საიტზე გამოუქვეყნებელი პროექტები", "Проекты, не опубликованные на сайте"),
      body: t(
        "Portfelimizin bir hissəsini yalnız üzvlər görür. O, şəxsi linkinizlə açılır.",
        "Portföyümüzün bir kısmını yalnızca üyeler görür. Kişisel bağlantınızla açılır.",
        "Part of our portfolio is shown to members only. It opens with your personal link.",
        "ჩვენი პორტფელის ნაწილს მხოლოდ წევრები ხედავენ. ის თქვენი პერსონალური ბმულით იხსნება.",
        "Часть нашего портфеля видят только участники. Она открывается по вашей персональной ссылке.",
      ),
    },
    {
      title: t("Qapalı təqdimatlar", "Kapalı sunumlar", "Closed presentations", "დახურული პრეზენტაციები", "Закрытые презентации"),
      body: t(
        "Developerlərin qapalı təqdimatlarına və satış startlarına dəvətlər.",
        "Geliştiricilerin kapalı sunumlarına ve satış başlangıçlarına davetler.",
        "Invitations to developers' closed presentations and sales launches.",
        "მოწვევები დეველოპერების დახურულ პრეზენტაციებზე და გაყიდვების დაწყებაზე.",
        "Приглашения на закрытые презентации и старты продаж застройщиков.",
      ),
    },
  ],
  collectionTitle: t("Kolleksiya", "Koleksiyon", "The collection", "კოლექცია", "Коллекция"),
  collectionLead: t(
    "Yalnız üzvlər üçün layihələr. Burada yer, mərhələ və qiymət diapazonu görünür; ad, developer və detallar şəxsi linklə açılır.",
    "Yalnızca üyelere gösterilen projeler. Burada konum, aşama ve fiyat aralığı görünür; ad, geliştirici ve ayrıntılar kişisel bağlantıyla açılır.",
    "Projects shown to members only. Location, stage and price range are visible here; the name, the developer and the details open with your personal link.",
    "პროექტები მხოლოდ წევრებისთვის. აქ ჩანს ლოკაცია, ეტაპი და ფასის დიაპაზონი; სახელი, დეველოპერი და დეტალები პერსონალური ბმულით იხსნება.",
    "Проекты только для участников. Здесь видны локация, этап и диапазон цен; название, застройщик и детали открываются по персональной ссылке.",
  ),
  accessTitle: t("Necə üzv olmaq olar", "Nasıl üye olunur", "How to join", "როგორ გავხდე წევრი", "Как стать участником"),
  accessLead: t(
    "Üzvlük şərtlərini şəxsən razılaşdırırıq. Ödəniş bank köçürməsi ilə edilir, onlayn ödəniş yoxdur.",
    "Üyelik koşullarını kişisel olarak belirliyoruz. Ödeme banka havalesiyle yapılır, çevrimiçi ödeme yoktur.",
    "Membership terms are agreed with you personally. Payment is by bank transfer: there is no online checkout.",
    "წევრობის პირობებს პირადად გითანხმებთ. გადახდა საბანკო გადარიცხვით ხდება, ონლაინ გადახდა არ არის.",
    "Условия членства мы согласовываем с вами лично. Оплата банковским переводом, онлайн-оплаты нет.",
  ),
  steps: [
    {
      title: t("Giriş istəyin", "Erişim isteyin", "Request access", "მოითხოვეთ წვდომა", "Запросите доступ"),
      body: t(
        "Aşağıda nömrənizi qoyun və sizinlə necə əlaqə saxlayaq, seçin.",
        "Aşağıya numaranızı bırakın ve size nasıl ulaşalım, seçin.",
        "Leave your number below and choose how we should reach you.",
        "დატოვეთ ნომერი ქვემოთ და აირჩიეთ, როგორ დაგიკავშირდეთ.",
        "Оставьте номер ниже и выберите, как с вами связаться.",
      ),
    },
    {
      title: t("Şərtləri razılaşdırın", "Koşullarda anlaşın", "Agree the terms", "შეათანხმეთ პირობები", "Согласуйте условия"),
      body: t(
        "Menecer sizə zəng edir, üzvlüyü izah edir və şərtləri sizinlə razılaşdırır.",
        "Yöneticiniz sizi arar, üyeliği anlatır ve koşulları sizinle belirler.",
        "Your manager calls you, explains the membership and agrees the terms with you.",
        "თქვენი მენეჯერი დაგირეკავთ, აგიხსნით წევრობას და პირობებს შეგითანხმებთ.",
        "Ваш менеджер позвонит, расскажет о членстве и согласует с вами условия.",
      ),
    },
    {
      title: t("Köçürməni edin", "Havaleyi yapın", "Make the transfer", "გადარიცხეთ თანხა", "Сделайте перевод"),
      body: t(
        "Bank rekvizitlərini yükləyin və ödənişin təyinatında adınızı və soyadınızı yazın. Sonra eyni formla bizə bildirin.",
        "Banka bilgilerini indirin ve ödeme açıklamasına adınızı ve soyadınızı yazın. Ardından aynı formla bize bildirin.",
        "Download the bank details and write your full name in the payment purpose. Then let us know with the same form.",
        "ჩამოტვირთეთ რეკვიზიტები და დანიშნულებაში მიუთითეთ თქვენი სახელი და გვარი. შემდეგ იმავე ფორმით შეგვატყობინეთ.",
        "Скачайте реквизиты и укажите в назначении платежа ваши имя и фамилию. Затем сообщите нам через ту же форму.",
      ),
    },
    {
      title: t("Linkinizi alın", "Bağlantınızı alın", "Receive your link", "მიიღეთ ბმული", "Получите ссылку"),
      body: t(
        "Tam kolleksiyaya şəxsi link. Yeni layihələr ona avtomatik əlavə olunur.",
        "Tüm koleksiyona kişisel bağlantı. Yeni projeler otomatik olarak eklenir.",
        "A personal link to the whole collection. New projects are added to it automatically.",
        "პერსონალური ბმული სრულ კოლექციაზე. ახალი პროექტები მას ავტომატურად ემატება.",
        "Персональная ссылка на всю коллекцию. Новые проекты добавляются в неё автоматически.",
      ),
    },
  ],
};

/* -------------------------------- parsing -------------------------------- */

/**
 * One five-language field, or the fallback.
 *
 * A stored field counts only when its source language is written: that is
 * the one language the panel requires and the one every fallback chain ends
 * in (`lib/i18n.ts`). The other four may be empty - `pick()` walks past them
 * - so a page saved in Georgian alone is a complete page.
 */
export function parseLocalizedText(
  value: unknown,
  fallback: Localized,
  max: number,
): Localized {
  if (!value || typeof value !== "object") return fallback;
  const raw = value as Record<string, unknown>;
  const source = raw[sourceLocale];
  if (typeof source !== "string" || !source.trim()) return fallback;

  // Kept as two words so a grep for visitor-facing old copy stays useful.
  const legacyBrand = ["Address", "Realty"].join(" ");
  const out = {} as Localized;
  for (const locale of locales) {
    const entry = raw[locale];
    // Existing Firestore pages may still hold the pre-correction brand. The
    // panel and public page share this parser, so both show the owner's
    // confirmed spelling without rewriting unrelated stored copy.
    out[locale] = typeof entry === "string"
      ? entry.trim().slice(0, max).replaceAll(legacyBrand, "Adress Realty")
      : "";
  }
  return out;
}

const EMPTY: Localized = t("", "", "", "", "");

/**
 * A list of title-and-body rows, or the fallback list.
 *
 * A row needs a title in the source language; its body may be blank. A list
 * that comes out empty is treated as not stored at all - a page with no
 * benefits is a page somebody broke, not a page somebody wanted.
 */
export function parseBlocks(
  value: unknown,
  fallback: LocalizedBlock[],
  max: number = PAGE_LIMITS.maxBlocks,
): LocalizedBlock[] {
  if (!Array.isArray(value)) return fallback;
  const blocks: LocalizedBlock[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    const title = parseLocalizedText(raw.title, EMPTY, PAGE_LIMITS.blockTitle);
    if (!title[sourceLocale]) continue;
    blocks.push({
      title,
      body: parseLocalizedText(raw.body, EMPTY, PAGE_LIMITS.blockBody),
    });
    if (blocks.length === max) break;
  }
  return blocks.length > 0 ? blocks : fallback;
}

/** The VIP page as stored, completed from the defaults wherever it is not. */
export function parseVipPage(data: unknown): VipPageContent {
  const raw =
    data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const d = DEFAULT_VIP_PAGE;
  const text = (key: keyof VipPageContent, max: number) =>
    parseLocalizedText(raw[key], d[key] as Localized, max);

  return {
    eyebrow: text("eyebrow", PAGE_LIMITS.short),
    title: text("title", PAGE_LIMITS.short),
    lead: text("lead", PAGE_LIMITS.long),
    benefits: parseBlocks(raw.benefits, d.benefits),
    collectionTitle: text("collectionTitle", PAGE_LIMITS.short),
    collectionLead: text("collectionLead", PAGE_LIMITS.long),
    accessTitle: text("accessTitle", PAGE_LIMITS.short),
    accessLead: text("accessLead", PAGE_LIMITS.long),
    steps: parseBlocks(raw.steps, d.steps),
  };
}

/* ------------------------------ Why Georgia ------------------------------ */

/**
 * A photo the office uploaded, or empty for the page's own temporary one.
 * Only the panel's Cloudinary uploads are accepted - the same host and path
 * `next.config.ts` lets the optimizer serve - and a URL too long to store is
 * refused rather than cut into a broken one.
 */
export function parsePageImage(value: unknown): string {
  if (typeof value !== "string" || value.length > 500) return "";
  return /^https:\/\/res\.cloudinary\.com\/[^\s]+\/image\/upload\//.test(value) ? value : "";
}

export const WHY_GEORGIA_PLACES = ["georgia", "tbilisi", "batumi"] as const;
export type WhyGeorgiaPlace = (typeof WHY_GEORGIA_PLACES)[number];

export type WhyGeorgiaContent = {
  eyebrow: Localized;
  title: Localized;
  lead: Localized;
  /**
   * Figures, each a number (`title`) and what it counts (`body`). Empty by
   * default and hidden while empty: every figure on this page is one the
   * client has supplied and can source, never one written here.
   */
  facts: LocalizedBlock[];
} & {
  [P in WhyGeorgiaPlace as `${P}Title` | `${P}Body`]: Localized;
} & {
  [P in WhyGeorgiaPlace as `${P}Points`]: LocalizedBlock[];
} & {
  [P in WhyGeorgiaPlace as `${P}Image`]: string;
};

/**
 * The first version of "Why Georgia", written 2026-09-27 for the page asked
 * for on the 2026-09-26 call (Georgia, Tbilisi and Batumi, with photos).
 *
 * Deliberately qualitative. There is no statistic, no law and no tax in it:
 * nothing a reader could check and find wrong. Where a figure would make the
 * case stronger - growth, tourist numbers, rental returns, prices per square
 * metre - the copy says what the place is like instead, and the `facts` list
 * is where the figure goes once the client supplies it with its source.
 * Place names (Kakheti, Gudauri, Vake) are geography, not claims.
 */
export const DEFAULT_WHY_GEORGIA_PAGE: WhyGeorgiaContent = {
  eyebrow: t("Niyə Gürcüstan", "Neden Gürcistan", "Why Georgia", "რატომ საქართველო", "Почему Грузия"),
  title: t(
    "Dağlarla dəniz arasında",
    "Dağlarla deniz arasında",
    "Between the mountains and the sea",
    "მთებსა და ზღვას შორის",
    "Между горами и морем",
  ),
  lead: t(
    "Gürcüstan ev almaq üçün bir-birindən çox fərqli yerlər təklif edən kiçik bir ölkədir: il boyu yaşayan paytaxt, yay üçün qurulmuş dəniz şəhəri, onların arasında isə dağlar, kurortlar və şərab bölgələri. Hər birini necə gördüyümüzü və hansının hansı alıcıya uyğun olduğunu danışırıq.",
    "Gürcistan, ev sahibi olmak için birbirinden çok farklı yerler sunan küçük bir ülke: yıl boyu yaşayan bir başkent, yaz için kurulmuş bir sahil şehri ve aralarında dağlar, tatil beldeleri ve şarap bölgeleri. Her birini nasıl gördüğümüzü ve hangisinin hangi alıcıya uyduğunu anlatıyoruz.",
    "Georgia is a small country with very different places to own a home: a capital that lives all year round, a seaside city built for summer, and mountains, resorts and wine country in between. Here is how we see each of them, and which buyer each one suits.",
    "საქართველო პატარა ქვეყანაა, სადაც სახლის შეძენა ძალიან განსხვავებულ ადგილებშია შესაძლებელი: დედაქალაქი, რომელიც მთელი წელი ცოცხლობს, ზღვისპირა ქალაქი, რომელიც ზაფხულისთვის შეიქმნა, და მათ შორის მთები, კურორტები და ღვინის მხარე. აქ მოგიყვებით, როგორ ვხედავთ თითოეულს და რომელი რომელ მყიდველს უხდება.",
    "Грузия - небольшая страна с очень разными местами для покупки жилья: столица, которая живёт круглый год, приморский город, созданный для лета, а между ними горы, курорты и винодельческие края. Рассказываем, как мы видим каждое из них и какому покупателю что подходит.",
  ),
  // კლიენტის ფაქტს ელოდება: figures (growth, visitors, rental returns, price
  // per square metre) go here only with the client's number and its source.
  facts: [],

  georgiaTitle: t(
    "Bir ölkə, bir neçə bazar",
    "Tek ülke, birden fazla pazar",
    "One country, several markets",
    "ერთი ქვეყანა, რამდენიმე ბაზარი",
    "Одна страна, несколько рынков",
  ),
  georgiaBody: t(
    "Gürcüstanda məsafələr qısadır, amma yerlər bir-birinə bənzəmir. Paytaxtın, Qara dəniz sahilinin, Qafqazın xizək kurortlarının və Kaxetiyanın şərab bölgəsinin hər birinin öz alıcısı, öz mövsümü və öz layihə növü var. Biz bütün ölkədə işləyirik, ona görə də söhbətə əlimizdə nə olduğundan yox, əmlakın sizə nə üçün lazım olduğundan başlayırıq.",
    "Gürcistan'da mesafeler kısa ama yerler birbirine benzemiyor. Başkentin, Karadeniz kıyısının, Kafkas kayak merkezlerinin ve Kaheti şarap bölgesinin her birinin kendi alıcısı, kendi sezonu ve kendi proje türü var. Tüm ülkede çalışıyoruz; bu yüzden işe elimizde ne olduğundan değil, mülkü ne için istediğinizden başlıyoruz.",
    "Distances in Georgia are short, but the places are not alike. The capital, the Black Sea coast, the ski resorts of the Caucasus and the wine country of Kakheti each have their own buyers, their own season and their own kind of project. We work across the whole country, so we start not with what we have on offer but with what you want the property for.",
    "საქართველოში მანძილები მოკლეა, ადგილები კი ერთმანეთს არ ჰგავს. დედაქალაქს, შავი ზღვის სანაპიროს, კავკასიონის სათხილამურო კურორტებს და კახეთის ღვინის მხარეს თავისი მყიდველი, თავისი სეზონი და თავისი ტიპის პროექტი აქვს. ჩვენ მთელ ქვეყანაში ვმუშაობთ, ამიტომ საუბარს იმით ვიწყებთ, რისთვის გჭირდებათ ქონება, და არა იმით, რა გვაქვს შეთავაზებაში.",
    "Расстояния в Грузии небольшие, но места не похожи друг на друга. У столицы, черноморского побережья, горнолыжных курортов Кавказа и винной Кахетии свой покупатель, свой сезон и свой тип проектов. Мы работаем по всей стране, поэтому начинаем не с того, что у нас есть, а с того, для чего вам нужна недвижимость.",
  ),
  georgiaPoints: [
    {
      title: t("Dağlar və şərab bölgəsi", "Dağlar ve şarap bölgesi", "Mountains and wine country", "მთა და ღვინის მხარე", "Горы и винный край"),
      body: t(
        "Qış üçün Qudauri və Bakuriani, şərab və sakit həyat üçün Kaxetiya: yalnız investisiya üçün deyil, ikinci ev üçün də yerlər.",
        "Kış için Gudauri ve Bakuriani, şarap ve sakin bir yaşam için Kaheti: yalnızca yatırım için değil, ikinci bir ev için de yerler.",
        "Gudauri and Bakuriani for winter, Kakheti for wine and a quieter life: places for a second home, not only for an investment.",
        "გუდაური და ბაკურიანი ზამთრისთვის, კახეთი ღვინისა და მშვიდი ცხოვრებისთვის: ადგილები მეორე სახლისთვის და არა მხოლოდ ინვესტიციისთვის.",
        "Гудаури и Бакуриани для зимы, Кахетия для вина и спокойной жизни: места для второго дома, а не только для инвестиций.",
      ),
    },
    {
      title: t("Bütün alış bir komanda ilə", "Tüm alım tek ekiple", "One team for the whole purchase", "ერთი გუნდი მთელ შენაძენზე", "Одна команда на всю покупку"),
      body: t(
        "Baxış, sənədlərin yoxlanılması və qeydiyyat bir agentliklə, layihə harada olursa olsun.",
        "Gezinti, belgelerin kontrolü ve tescil tek bir ajansla, proje nerede olursa olsun.",
        "Viewings, checking the documents and registration with one agency, wherever the project is.",
        "დათვალიერება, საბუთების შემოწმება და რეგისტრაცია ერთ სააგენტოსთან, სადაც არ უნდა იყოს პროექტი.",
        "Просмотры, проверка документов и регистрация с одним агентством, где бы ни находился проект.",
      ),
    },
    {
      title: t("Uzaqdan da", "Uzaktan da", "From a distance, too", "დისტანციურადაც", "И на расстоянии"),
      body: t(
        "Gələ bilmirsinizsə, alışı uzaqdan tamamlamaq olar və biz hər şeyi buradan idarə edirik.",
        "Gelemiyorsanız alım uzaktan tamamlanabilir; her şeyi buradan biz yürütüyoruz.",
        "If you cannot travel, the purchase can be completed remotely, and we handle it from here.",
        "თუ ჩამოსვლა ვერ ხერხდება, შენაძენი დისტანციურად სრულდება და ყველაფერს აქედან ჩვენ ვაგვარებთ.",
        "Если вы не можете приехать, покупку можно оформить удалённо, а всё на месте мы берём на себя.",
      ),
    },
  ],
  // Temporary photos, 2026-09-27, from Unsplash (free licence, no credit
  // required): the empty string means the page's own placeholder, which
  // `lib/why-georgia.ts` supplies. Replaced from the panel with the client's.
  georgiaImage: "",

  tbilisiTitle: t(
    "İl boyu yaşayan paytaxt",
    "Yıl boyu yaşayan başkent",
    "A capital that lives all year",
    "დედაქალაქი, რომელიც მთელი წელი ცოცხლობს",
    "Столица, которая живёт круглый год",
  ),
  tbilisiBody: t(
    "Tbilisi Gürcüstanın biznesi, universitetləri və mədəni həyatıdır və qışda boşalmır. Köhnə Tbilisi eyvanlarını və həyətlərini qoruyur, Vake və Saburtalo köklü yaşayış rayonlarıdır, yeni layihələr isə göllərin ətrafında və şəhərin kənarlarında ucalır. Burada tələb şəhərdə yaşayanlardan gəlir: ailələrdən, mütəxəssislərdən və uzunmüddətli kirayəçilərdən.",
    "Tiflis, Gürcistan'ın iş dünyası, üniversiteleri ve kültür hayatıdır; kışın boşalmaz. Eski Tiflis balkonlarını ve avlularını koruyor, Vake ve Saburtalo köklü konut semtleri, yeni projeler ise göllerin çevresinde ve şehrin kenarlarında yükseliyor. Buradaki talep şehirde yaşayanlardan geliyor: aileler, profesyoneller ve uzun dönem kiracılar.",
    "Tbilisi is where Georgia's business, universities and cultural life are, and it does not empty out in winter. Old Tbilisi keeps its balconies and courtyards, Vake and Saburtalo are the established residential districts, and new projects are rising around the lakes and at the edges of the city. Demand here comes from people who live in the city: families, professionals and long-term tenants.",
    "თბილისი საქართველოს ბიზნესის, უნივერსიტეტებისა და კულტურული ცხოვრების ცენტრია, და ზამთარში არ იცლება. ძველი თბილისი თავის აივნებსა და ეზოებს ინარჩუნებს, ვაკე და საბურთალო დამკვიდრებული საცხოვრებელი უბნებია, ახალი პროექტები კი ტბების გარშემო და ქალაქის განაპირას შენდება. აქ მოთხოვნა ქალაქში მცხოვრებთაგან მოდის: ოჯახებისგან, პროფესიონალებისა და გრძელვადიანი დამქირავებლებისგან.",
    "Тбилиси - это деловая, университетская и культурная жизнь Грузии, и зимой он не пустеет. Старый Тбилиси хранит свои балконы и дворики, Ваке и Сабуртало - сложившиеся жилые районы, а новые проекты растут у озёр и на окраинах города. Спрос здесь создают те, кто живёт в городе: семьи, специалисты и долгосрочные арендаторы.",
  ),
  tbilisiPoints: [
    {
      title: t("Uzunmüddətli kirayə", "Uzun dönem kira", "Long-term rent", "გრძელვადიანი გაქირავება", "Долгосрочная аренда"),
      body: t(
        "Kirayəçilər gecələrlə deyil, aylarla və illərlə qalır: gəlir daha sabit, idarəetmə isə daha sadə olur.",
        "Kiracılar geceler değil, aylar ve yıllar boyunca kalıyor: gelir daha istikrarlı, yönetim daha basit.",
        "Tenants stay for months and years rather than nights, which makes the income steadier and the management simpler.",
        "დამქირავებლები ღამეებით კი არა, თვეებითა და წლებით რჩებიან: შემოსავალი უფრო სტაბილურია, მართვა კი უფრო მარტივი.",
        "Арендаторы живут месяцами и годами, а не ночами: доход стабильнее, а управление проще.",
      ),
    },
    {
      title: t("Xarakterli rayonlar", "Karakterli semtler", "Districts with a character", "უბნები თავისი ხასიათით", "Районы со своим характером"),
      body: t(
        "Köhnə şəhərdən Vakenin yaşıl təpələrinə və yeni göl kənarı məhəllələrə qədər hər rayon başqa alıcıya uyğundur.",
        "Eski şehirden Vake'nin yeşil tepelerine ve yeni göl kenarı mahallelere kadar her semt farklı bir alıcıya uyar.",
        "From the old town to the green hills of Vake and the new lakeside neighbourhoods, each district suits a different buyer.",
        "ძველი ქალაქიდან ვაკის მწვანე ფერდობებამდე და ახალ ტბისპირა უბნებამდე, ყოველი უბანი სხვა მყიდველს უხდება.",
        "От старого города до зелёных холмов Ваке и новых кварталов у озёр: каждый район подходит своему покупателю.",
      ),
    },
    {
      title: t("Yaşamaq və ya kirayə vermək üçün", "Yaşamak ya da kiraya vermek için", "To live in or to let", "საცხოვრებლად ან გასაქირავებლად", "Для жизни или для аренды"),
      body: t(
        "Tbilisidə mənzil həm ailəniz üçün ev, həm də kirayə verilən əmlak ola bilər, qərarınızı sonra dəyişə bilərsiniz.",
        "Tiflis'te bir daire hem aileniz için bir ev hem de kiraya verilecek bir mülk olabilir; kararınızı sonra değiştirebilirsiniz.",
        "An apartment in Tbilisi works both as a home for your family and as a property to let, and you can change your mind later.",
        "ბინა თბილისში შეიძლება იყოს როგორც თქვენი ოჯახის სახლი, ისე გასაქირავებელი ქონება, და გადაწყვეტილების შეცვლა მოგვიანებითაც შეგიძლიათ.",
        "Квартира в Тбилиси может быть и домом для вашей семьи, и объектом для аренды, а решение можно поменять позже.",
      ),
    },
  ],
  tbilisiImage: "",

  batumiTitle: t("Qara dəniz sahili", "Karadeniz kıyısı", "The Black Sea coast", "შავი ზღვის სანაპირო", "Черноморское побережье"),
  batumiBody: t(
    "Batumi Gürcüstanın dəniz şəhəridir: bulvar, sahil boyu qüllələr və onların arxasında yaxın dağlar. Onun ritmi mövsümə tabedir, yayda canlı, qışda sakit, və buradakı bir çox yeni layihə tətil kirayəsi nəzərə alınaraq tikilir. VIP kolleksiyamızın mərkəzi də buradadır.",
    "Batum, Gürcistan'ın sahil şehri: bulvar, kıyı boyunca kuleler ve hemen arkalarında dağlar. Ritmi mevsime bağlı, yazın hareketli, kışın sakin; buradaki birçok yeni proje tatil kiralaması düşünülerek inşa ediliyor. VIP koleksiyonumuzun odağı da burası.",
    "Batumi is Georgia's seaside city: the boulevard, the towers along the shore and the mountains close behind them. Its rhythm follows the season, busy in summer and calm in winter, and many new projects here are built with holiday letting in mind. It is also where our VIP collection is focused.",
    "ბათუმი საქართველოს ზღვისპირა ქალაქია: ბულვარი, სანაპიროს გასწვრივ აღმართული კოშკები და მათ უკან ახლოს მდგარი მთები. მისი რიტმი სეზონს მიჰყვება, ზაფხულში ხმაურიანია, ზამთარში მშვიდი, და აქ ბევრი ახალი პროექტი დასასვენებლად გაქირავების გათვლით შენდება. ჩვენი VIP კოლექციის აქცენტიც ბათუმზეა.",
    "Батуми - приморский город Грузии: бульвар, башни вдоль берега и горы совсем рядом за ними. Его ритм подчиняется сезону, летом оживлённый, зимой спокойный, и многие новые проекты здесь строятся с расчётом на курортную аренду. Здесь же и фокус нашей VIP-коллекции.",
  ),
  batumiPoints: [
    {
      title: t("Qısamüddətli kirayə", "Kısa dönem kira", "Short-term rent", "მოკლევადიანი გაქირავება", "Краткосрочная аренда"),
      body: t(
        "Tətil kirayəsi mövsümdə daha çox, qışda daha az gətirir, ona görə də hər rəqəmi vəd kimi deyil, ssenari kimi göstəririk.",
        "Tatil kiralaması sezonda daha çok, kışın daha az getirir; bu yüzden her rakamı bir vaat olarak değil, bir senaryo olarak gösteriyoruz.",
        "Holiday letting brings more in the season and less in winter, so we show every figure as a scenario, not as a promise.",
        "დასასვენებლად გაქირავება სეზონზე მეტს მოაქვს, ზამთარში ნაკლებს, ამიტომ ყოველ ციფრს დაპირებად კი არა, სცენარად გაჩვენებთ.",
        "Курортная аренда приносит больше в сезон и меньше зимой, поэтому каждую цифру мы показываем как сценарий, а не как обещание.",
      ),
    },
    {
      title: t("Dəniz mənzərəsi", "Deniz manzarası", "The sea view", "ხედი ზღვაზე", "Вид на море"),
      body: t(
        "Mənzərə qiymətin bir hissəsidir: seçməzdən əvvəl binanın mərtəbələrini və tərəflərini müqayisə edirik.",
        "Manzara fiyatın bir parçası: seçmeden önce binanın katlarını ve cephelerini karşılaştırıyoruz.",
        "The view is part of the price: we compare the floors and the sides of the building before you choose.",
        "ხედი ფასის ნაწილია: არჩევამდე შენობის სართულებსა და მხარეებს ერთმანეთს ვადარებთ.",
        "Вид - часть цены: перед выбором мы сравниваем этажи и стороны здания.",
      ),
    },
    {
      title: t("Sizin üçün idarə olunur", "Sizin için yönetilir", "Managed for you", "თქვენ მაგივრად იმართება", "Управление за вас"),
      body: t(
        "Burada yaşamırsınızsa, kirayə və qulluq idarəetmə şirkətinə verilə bilər, biz də onu seçməyə kömək edirik.",
        "Burada yaşamıyorsanız kiralama ve bakım bir yönetim şirketine devredilebilir; seçmenize biz yardımcı oluyoruz.",
        "If you do not live here, letting and upkeep can be handed to a management company, and we help you choose one.",
        "თუ აქ არ ცხოვრობთ, გაქირავება და მოვლა მმართველ კომპანიას შეიძლება გადაეცეს, და მის შერჩევაში დაგეხმარებით.",
        "Если вы живёте не здесь, аренду и обслуживание можно передать управляющей компании, а мы поможем её выбрать.",
      ),
    },
  ],
  batumiImage: "",
};

/** "Why Georgia" as stored, completed from the defaults wherever it is not. */
export function parseWhyGeorgiaPage(data: unknown): WhyGeorgiaContent {
  const raw =
    data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const d = DEFAULT_WHY_GEORGIA_PAGE;
  const text = (key: string, fallback: Localized, max: number) =>
    parseLocalizedText(raw[key], fallback, max);

  const out = {
    eyebrow: text("eyebrow", d.eyebrow, PAGE_LIMITS.short),
    title: text("title", d.title, PAGE_LIMITS.short),
    lead: text("lead", d.lead, PAGE_LIMITS.long),
    // A stored empty list is a choice here, not a breakage: the figures are
    // optional, so `[]` stays `[]` rather than falling back.
    facts: Array.isArray(raw.facts) ? parseBlocks(raw.facts, []) : d.facts,
  } as WhyGeorgiaContent;

  for (const place of WHY_GEORGIA_PLACES) {
    out[`${place}Title`] = text(`${place}Title`, d[`${place}Title`], PAGE_LIMITS.short);
    out[`${place}Body`] = text(`${place}Body`, d[`${place}Body`], PAGE_LIMITS.long);
    out[`${place}Points`] = parseBlocks(raw[`${place}Points`], d[`${place}Points`]);
    out[`${place}Image`] = parsePageImage(raw[`${place}Image`]);
  }
  return out;
}

/* --------------------------------- About --------------------------------- */

export type AboutPageContent = {
  eyebrow: Localized;
  title: Localized;
  lead: Localized;
  whoTitle: Localized;
  whoBody: Localized;
  /** An office or team photograph beside "who we are"; none until uploaded. */
  image: string;
  principlesTitle: Localized;
  principles: LocalizedBlock[];
  stepsTitle: Localized;
  steps: LocalizedBlock[];
};

/**
 * The About page, written 2026-09-27 to replace the placeholder that borrowed
 * the hero's subtitle and the home page's Why Us.
 *
 * Every claim is one the site already makes and the client has seen: the 0%
 * buyer commission and direct developer prices (`advantages` in
 * lib/data.ts), the legal support and the crypto settlement (the same), a
 * purchase by power of attorney and registration at the Public Service Hall
 * (the FAQ), the airport tour (/tour), the four messengers (the call-back
 * form). Nothing about the agency's founding, size or deal count: those wait
 * for the client, and `tests/pages.test.ts` fails if a digit appears.
 */
export const DEFAULT_ABOUT_PAGE: AboutPageContent = {
  eyebrow: t("Haqqımızda", "Hakkımızda", "About us", "ჩვენ შესახებ", "О нас"),
  title: t(
    "Gürcüstanda alıcı üçün seçilmiş daşınmaz əmlak",
    "Gürcistan'da alıcı için seçilmiş gayrimenkul",
    "Real estate in Georgia, chosen for the buyer",
    "უძრავი ქონება საქართველოში, შერჩეული მყიდველისთვის",
    "Недвижимость в Грузии, отобранная для покупателя",
  ),
  lead: t(
    "Adress Realty bütün Gürcüstanda işləyən premium daşınmaz əmlak və investisiya agentliyidir. Xarici və yerli investorlar üçün layihələr seçir, qiymətləri birbaşa developerlərdən alır və alışın hər addımını, ilk söhbətdən mülkiyyətin qeydiyyatına qədər, özümüz aparırıq. Bunun üçün heç nə ödəmirsiniz: haqqımızı developer ödəyir.",
    "Adress Realty, tüm Gürcistan'da çalışan premium bir gayrimenkul ve yatırım ajansıdır. Yabancı ve yerli yatırımcılar için projeler seçiyor, fiyatları doğrudan geliştiricilerden alıyor ve alımın her adımını, ilk görüşmeden mülkiyetin tesciline kadar biz yürütüyoruz. Bunun için hiçbir şey ödemezsiniz: ücretimizi geliştirici karşılar.",
    "Adress Realty is a premium real estate and investment agency working across Georgia. We choose projects for foreign and local investors, take our prices directly from the developers and lead every step of the purchase, from the first conversation to the registration of ownership. You pay nothing for it: the developer covers our fee.",
    "Adress Realty პრემიუმ უძრავი ქონების და საინვესტიციო სააგენტოა, რომელიც მთელ საქართველოში მუშაობს. ვარჩევთ პროექტებს უცხოელი და ადგილობრივი ინვესტორებისთვის, ფასებს პირდაპირ დეველოპერებისგან ვიღებთ და ყიდვის ყველა ნაბიჯს ჩვენ ვუძღვებით, პირველი საუბრიდან საკუთრების რეგისტრაციამდე. თქვენ ამაში არაფერს იხდით: ჩვენს ანაზღაურებას დეველოპერი ფარავს.",
    "Adress Realty - премиальное агентство недвижимости и инвестиций, работающее по всей Грузии. Мы отбираем проекты для иностранных и местных инвесторов, берём цены напрямую у застройщиков и ведём каждый шаг покупки, от первого разговора до регистрации права собственности. Вы за это ничего не платите: наше вознаграждение покрывает застройщик.",
  ),
  whoTitle: t("Biz kimik", "Biz kimiz", "Who we are", "ვინ ვართ", "Кто мы"),
  whoBody: t(
    "Başqa ölkədə mənzil almaq çox vaxt satıcının sözünə güvənmək deməkdir. Biz alıcının tərəfindəyik: satmaq üçün öz binamız yoxdur, ona görə də yeganə işimiz sizin üçün ən etibarlı variantı tapmaqdır. Developerlərlə birbaşa işləyirik, tərəfdaşlıq müqavilələri isə bizə start qiymətlərinə, qapalı mərhələlərə və açıq bazara heç vaxt çıxmayan mənzillərə giriş verir.",
    "Başka bir ülkede daire almak çoğu zaman satıcının sözüne güvenmek demektir. Biz alıcının tarafındayız: satacak kendi binamız yok, bu yüzden tek işimiz sizin için en güvenilir seçeneği bulmak. Geliştiricilerle doğrudan çalışıyoruz; iş ortaklığı anlaşmaları bize başlangıç fiyatlarına, kapalı etaplara ve açık piyasaya hiç çıkmayan dairelere erişim sağlıyor.",
    "Buying an apartment in another country often means relying on the seller's word. We stand on the buyer's side: we have no building of our own to sell, so our only job is to find the option you can trust most. We work with developers directly, and partnership agreements give us access to launch prices, closed phases and apartments that never reach the open market.",
    "უცხო ქვეყანაში ბინის ყიდვა ხშირად გამყიდველის სიტყვის იმედად დარჩენას ნიშნავს. ჩვენ მყიდველის მხარეს ვდგავართ: საკუთარი კორპუსი არ გვაქვს გასაყიდი, ამიტომ ჩვენი საქმე მხოლოდ ისაა, რომ თქვენთვის ყველაზე სანდო ვარიანტი ვიპოვოთ. დეველოპერებთან პირდაპირ ვმუშაობთ, და პარტნიორული ხელშეკრულებები გვაძლევს წვდომას სტარტ-ფასებზე, დახურულ ეტაპებზე და ბინებზე, რომლებიც ღია ბაზარზე არ გამოდის.",
    "Купить квартиру в другой стране часто значит полагаться на слово продавца. Мы на стороне покупателя: у нас нет собственного дома на продажу, поэтому наша задача одна - найти для вас самый надёжный вариант. Мы работаем с застройщиками напрямую, а партнёрские соглашения дают нам доступ к стартовым ценам, закрытым этапам и квартирам, которые не выходят на открытый рынок.",
  ),
  image: "",
  principlesTitle: t("Prinsiplərimiz", "İlkelerimiz", "Our principles", "ჩვენი პრინციპები", "Наши принципы"),
  principles: [
    {
      title: t("Alıcı üçün işləyirik", "Alıcı için çalışıyoruz", "We work for the buyer", "ვმუშაობთ მყიდველისთვის", "Работаем на покупателя"),
      body: t(
        "Haqqımızı developer ödəyir, ona görə də qiymət developerin satış ofisindəki ilə tam eynidir. Tövsiyəmiz heç bir binaya bağlı deyil.",
        "Ücretimizi geliştirici öder; bu yüzden fiyat, geliştiricinin satış ofisindekiyle tamamen aynıdır. Tavsiyemiz hiçbir binaya bağlı değildir.",
        "The developer pays our fee, so the price is exactly what it is at the developer's sales office. Our advice is not tied to any one building.",
        "ჩვენს ანაზღაურებას დეველოპერი იხდის, ამიტომ ფასი ზუსტად იგივეა, რაც დეველოპერის გაყიდვების ოფისში. ჩვენი რჩევა არც ერთ კორპუსზე არ არის მიბმული.",
        "Наше вознаграждение платит застройщик, поэтому цена ровно та же, что в его отделе продаж. Наш совет не привязан ни к одному дому.",
      ),
    },
    {
      title: t("Biz seçirik, siz qərar verirsiniz", "Biz seçeriz, siz karar verirsiniz", "We choose, you decide", "ჩვენ ვარჩევთ, თქვენ წყვეტთ", "Мы отбираем, вы решаете"),
      body: t(
        "Bütün bazardan seçirik və hər mənzil üçün real rəqəmləri göstəririk: kirayə potensialı, doluluq ssenariləri və geri qaytarma müddəti, reklam vədləri yox.",
        "Tüm piyasadan seçiyor ve her daire için gerçek rakamları gösteriyoruz: kira potansiyeli, doluluk senaryoları ve geri dönüş süresi; pazarlama vaatleri değil.",
        "We choose from the whole market and show you real figures for every apartment: the rental potential, occupancy scenarios and the payback period, not marketing promises.",
        "ვარჩევთ მთელი ბაზრიდან და ყოველ ბინაზე რეალურ ციფრებს გაჩვენებთ: გაქირავების პოტენციალს, დატვირთვის სცენარებს და ამოგების ვადას, და არა სარეკლამო დაპირებებს.",
        "Мы выбираем из всего рынка и по каждой квартире показываем реальные цифры: потенциал аренды, сценарии загрузки и срок окупаемости, а не рекламные обещания.",
      ),
    },
    {
      title: t("Sənədləri biz həll edirik", "Evrakları biz hallederiz", "We handle the paperwork", "საბუთებს ჩვენ ვაგვარებთ", "Документы берём на себя"),
      body: t(
        "Müqavilənin yoxlanılması, ictimai reyestrdən çıxarış, xarici alıcının sənədləri, notarius və qeydiyyat. Gələ bilmirsinizsə, hər şey etibarnamə ilə edilir. Bank köçürməsi və ya kriptovalyuta (USDT, BTC) ilə ödəyə bilərsiniz.",
        "Sözleşme kontrolü, tapu sicilinden kayıt örneği, yabancı alıcının belgeleri, noter ve tescil. Gelemiyorsanız her şey vekaletnameyle yapılır. Banka havalesi ya da kripto para (USDT, BTC) ile ödeyebilirsiniz.",
        "Contract review, an extract from the public registry, a foreign buyer's documents, the notary and registration. If you cannot come, everything is done by power of attorney. You can pay by bank transfer or in cryptocurrency (USDT, BTC).",
        "ხელშეკრულების შემოწმება, საჯარო რეესტრის ამონაწერი, უცხოელი მყიდველის დოკუმენტები, ნოტარიუსი და რეგისტრაცია. თუ ჩამოსვლა არ შეგიძლიათ, ყველაფერი მინდობილობით კეთდება. გადახდა შესაძლებელია საბანკო გადარიცხვით ან კრიპტოვალუტით (USDT, BTC).",
        "Проверка договора, выписка из публичного реестра, документы иностранного покупателя, нотариус и регистрация. Если вы не можете приехать, всё делается по доверенности. Оплатить можно банковским переводом или криптовалютой (USDT, BTC).",
      ),
    },
    {
      title: t("Bütün Gürcüstan", "Tüm Gürcistan", "The whole of Georgia", "მთელი საქართველო", "Вся Грузия"),
      body: t(
        "Tbilisi və Batumi, həmçinin onlardan kənardakı bütün premium yerlər: dağlar, sahil, şərab bölgəsi.",
        "Tiflis ve Batum ile ötesindeki tüm premium konumlar: dağlar, kıyı, şarap bölgesi.",
        "Tbilisi and Batumi, and every premium location beyond them: the mountains, the coast, the wine country.",
        "თბილისი და ბათუმი, და ყველა პრემიუმ ლოკაცია მათ მიღმა: მთა, ზღვისპირეთი, ღვინის მხარე.",
        "Тбилиси и Батуми, и все премиальные локации за их пределами: горы, побережье, винный край.",
      ),
    },
  ],
  stepsTitle: t("Necə işləyirik", "Nasıl çalışıyoruz", "How we work", "როგორ ვმუშაობთ", "Как мы работаем"),
  steps: [
    {
      title: t("Söhbət", "Görüşme", "A conversation", "საუბარი", "Разговор"),
      body: t(
        "Nə axtardığınızı deyin: yaşamaq üçün, yoxsa investisiya üçün, hansı büdcə ilə və nə vaxt. Telefonla və ya WhatsApp, Viber, Telegram vasitəsilə.",
        "Ne aradığınızı anlatın: yaşamak için mi yatırım için mi, hangi bütçeyle ve ne zaman. Telefonla ya da WhatsApp, Viber veya Telegram'dan.",
        "Tell us what you are looking for: to live in or to invest, with what budget and when. By phone or on WhatsApp, Viber or Telegram.",
        "გვითხარით, რას ეძებთ: საცხოვრებლად თუ ინვესტიციისთვის, რა ბიუჯეტით და როდის. ზარით ან WhatsApp-ში, Viber-ში, Telegram-ში.",
        "Расскажите, что вы ищете: для жизни или для инвестиций, с каким бюджетом и к какому сроку. По телефону или в WhatsApp, Viber, Telegram.",
      ),
    },
    {
      title: t("Seçim", "Seçki", "A selection", "შერჩევა", "Подборка"),
      body: t(
        "Uyğun layihələri developerin birbaşa qiymətləri ilə və hər biri üçün dürüst hesabla təklif edirik.",
        "Size uygun projeleri, geliştiricinin doğrudan fiyatlarıyla ve her biri için dürüst bir hesapla öneriyoruz.",
        "We recommend the projects that fit, at the developer's direct prices and with an honest calculation for each.",
        "გირჩევთ შესაფერის პროექტებს, დეველოპერის პირდაპირი ფასებით და თითოეულის პატიოსანი გათვლით.",
        "Мы предлагаем подходящие проекты по прямым ценам застройщика и с честным расчётом по каждому.",
      ),
    },
    {
      title: t("Baxış", "Gezinti", "Viewings", "დათვალიერება", "Просмотры"),
      body: t(
        "Yerində, hava limanından təşkil etdiyimiz turla. Gələ bilməsəniz, alışı uzaqdan aparırıq.",
        "Yerinde, havalimanından itibaren düzenlediğimiz bir turla. Gelemezseniz alımı uzaktan yürütüyoruz.",
        "In person, on a tour we arrange from the airport. If you cannot come, we carry out the purchase remotely.",
        "ადგილზე, ტურით, რომელსაც აეროპორტიდან ვაწყობთ. თუ ჩამოსვლა არ გამოგივათ, ყიდვას დისტანციურად ვატარებთ.",
        "На месте, в туре, который мы организуем от аэропорта. Если приехать не получится, проводим покупку удалённо.",
      ),
    },
    {
      title: t("Sövdələşmə", "Satış işlemi", "The purchase", "გარიგება", "Сделка"),
      body: t(
        "Müqaviləni yoxlayır, sizinlə birlikdə notariusa və Ədliyyə Evinə gedir və alışı mülkiyyətin adınıza qeydiyyatına qədər müşayiət edirik.",
        "Sözleşmeyi kontrol ediyor, sizinle birlikte notere ve Kamu Hizmetleri Salonu'na gidiyor ve alımı mülkiyetin adınıza tesciline kadar takip ediyoruz.",
        "We check the contract, go with you to the notary and the Public Service Hall and see the purchase through to the registration of ownership in your name.",
        "ვამოწმებთ ხელშეკრულებას, თქვენთან ერთად მივდივართ ნოტარიუსთან და იუსტიციის სახლში და ყიდვას ბოლომდე მივყვებით, საკუთრების თქვენს სახელზე რეგისტრაციამდე.",
        "Проверяем договор, идём с вами к нотариусу и в Дом юстиции и сопровождаем покупку до регистрации права собственности на ваше имя.",
      ),
    },
  ],
};

/** The About page as stored, completed from the defaults wherever it is not. */
export function parseAboutPage(data: unknown): AboutPageContent {
  const raw =
    data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const d = DEFAULT_ABOUT_PAGE;
  const text = (key: keyof AboutPageContent, max: number) =>
    parseLocalizedText(raw[key], d[key] as Localized, max);

  return {
    eyebrow: text("eyebrow", PAGE_LIMITS.short),
    title: text("title", PAGE_LIMITS.short),
    lead: text("lead", PAGE_LIMITS.long),
    whoTitle: text("whoTitle", PAGE_LIMITS.short),
    whoBody: text("whoBody", PAGE_LIMITS.long),
    image: parsePageImage(raw.image),
    principlesTitle: text("principlesTitle", PAGE_LIMITS.short),
    principles: parseBlocks(raw.principles, d.principles),
    stepsTitle: text("stepsTitle", PAGE_LIMITS.short),
    steps: parseBlocks(raw.steps, d.steps),
  };
}

/* --------------------------------- Home ---------------------------------- */

/**
 * The home page's selling copy (2026-09-29): the office asked to rewrite the
 * first page the way it already rewrites About and Why Georgia.
 *
 * What is here is what makes the pitch - the hero, the figures, the section
 * headings, the reasons, the FAQ, the contact plate. What is not: the search
 * card, the buttons, the tour section (it is the /tour page's own, and its
 * steps are shared with the search card) and anything a broker already
 * edits elsewhere - projects, partners, phone numbers.
 *
 * Why Us, the FAQ and the contact plate also appear on /tour, /about and
 * /why-georgia. They are one section each, not a copy per page, so those
 * routes read this document too and a correction lands everywhere at once.
 *
 * The defaults are the repo copy the site showed before this existed, taken
 * by reference from `dict` and `advantages` rather than copied, so there is
 * one place those words are written.
 */
export type HomePageContent = {
  heroEyebrow: Localized;
  heroTitle: Localized;
  heroSubtitle: Localized;
  /**
   * A photograph in place of the hero video; empty keeps the video. A still
   * and not an uploaded video because the panel's upload path is for images
   * (`ImageUpload`, Cloudinary); replacing the footage itself is still a
   * file in `public/` and a deploy.
   */
  heroImage: string;
  /** The figures band under the hero: a value (`title`) and what it counts. */
  stats: LocalizedBlock[];
  showcaseEyebrow: Localized;
  showcaseTitle: Localized;
  showcaseLead: Localized;
  whyEyebrow: Localized;
  whyTitle: Localized;
  whyLead: Localized;
  advantages: LocalizedBlock[];
  faqEyebrow: Localized;
  faqTitle: Localized;
  /** A question (`title`) and its answer. */
  faq: LocalizedBlock[];
  contactEyebrow: Localized;
  contactTitle: Localized;
  contactLead: Localized;
};

/**
 * Four at most: the band is one row, and a fifth figure at phone-to-tablet
 * widths is a label squeezed to one word a line.
 */
export const MAX_HOME_STATS = 4;

const figure = (value: string, label: Localized): LocalizedBlock => ({
  title: t(value, value, value, value, value),
  body: label,
});

export const DEFAULT_HOME_PAGE: HomePageContent = {
  heroEyebrow: dict.hero.eyebrow,
  heroTitle: dict.hero.title,
  heroSubtitle: dict.hero.subtitle,
  heroImage: "",
  stats: [
    figure("0%", dict.hero.statCommission),
    figure("150+", dict.hero.statUnits),
    figure("12+", dict.hero.statDevelopers),
  ],
  showcaseEyebrow: dict.projects.eyebrow,
  showcaseTitle: dict.projects.title,
  showcaseLead: dict.projects.description,
  whyEyebrow: dict.why.eyebrow,
  whyTitle: dict.why.title,
  whyLead: dict.why.description,
  advantages: advantages.map(({ title, body }) => ({ title, body })),
  faqEyebrow: dict.faq.eyebrow,
  faqTitle: dict.faq.title,
  faq: [
    { title: dict.faq.q1, body: dict.faq.a1 },
    { title: dict.faq.q2, body: dict.faq.a2 },
    { title: dict.faq.q3, body: dict.faq.a3 },
    { title: dict.faq.q4, body: dict.faq.a4 },
  ],
  contactEyebrow: dict.contact.eyebrow,
  contactTitle: dict.contact.title,
  contactLead: dict.contact.description,
};

/** The home page as stored, completed from the defaults wherever it is not. */
export function parseHomePage(data: unknown): HomePageContent {
  const raw =
    data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const d = DEFAULT_HOME_PAGE;
  const text = (key: keyof HomePageContent, max: number) =>
    parseLocalizedText(raw[key], d[key] as Localized, max);

  return {
    heroEyebrow: text("heroEyebrow", PAGE_LIMITS.short),
    heroTitle: text("heroTitle", PAGE_LIMITS.short),
    heroSubtitle: text("heroSubtitle", PAGE_LIMITS.long),
    heroImage: parsePageImage(raw.heroImage),
    // Optional, like the Why Georgia figures: a stored `[]` hides the band.
    stats: Array.isArray(raw.stats) ? parseBlocks(raw.stats, [], MAX_HOME_STATS) : d.stats,
    showcaseEyebrow: text("showcaseEyebrow", PAGE_LIMITS.short),
    showcaseTitle: text("showcaseTitle", PAGE_LIMITS.short),
    showcaseLead: text("showcaseLead", PAGE_LIMITS.long),
    whyEyebrow: text("whyEyebrow", PAGE_LIMITS.short),
    whyTitle: text("whyTitle", PAGE_LIMITS.short),
    whyLead: text("whyLead", PAGE_LIMITS.long),
    advantages: parseBlocks(raw.advantages, d.advantages),
    faqEyebrow: text("faqEyebrow", PAGE_LIMITS.short),
    faqTitle: text("faqTitle", PAGE_LIMITS.short),
    faq: parseBlocks(raw.faq, d.faq),
    contactEyebrow: text("contactEyebrow", PAGE_LIMITS.short),
    contactTitle: text("contactTitle", PAGE_LIMITS.short),
    contactLead: text("contactLead", PAGE_LIMITS.long),
  };
}

/**
 * Which fields each home section draws. A client component is sent only its
 * own: handing the whole page to six of them would put it into the HTML six
 * times, in five languages each.
 */
export const HOME_SECTIONS = {
  hero: ["heroEyebrow", "heroTitle", "heroSubtitle", "heroImage"],
  showcase: ["showcaseEyebrow", "showcaseTitle", "showcaseLead"],
  why: ["whyEyebrow", "whyTitle", "whyLead", "advantages"],
  faq: ["faqEyebrow", "faqTitle", "faq"],
  contact: ["contactEyebrow", "contactTitle", "contactLead"],
} as const satisfies Record<string, readonly (keyof HomePageContent)[]>;

export type HomeSectionId = keyof typeof HOME_SECTIONS;
export type HomeSection<S extends HomeSectionId> = Pick<
  HomePageContent,
  (typeof HOME_SECTIONS)[S][number]
>;

export function homeSection<S extends HomeSectionId>(
  home: HomePageContent,
  section: S,
): HomeSection<S> {
  const out: Record<string, unknown> = {};
  for (const key of HOME_SECTIONS[section]) out[key] = home[key];
  return out as HomeSection<S>;
}

/** The pages the panel can edit, by document id. */
export const PAGE_IDS = ["vip", "why-georgia", "about", "home"] as const;
export type PageId = (typeof PAGE_IDS)[number];
