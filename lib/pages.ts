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
  eyebrow: t("Address Realty VIP", "Address Realty VIP", "Address Realty VIP", "Address Realty VIP", "Address Realty VIP"),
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

  const out = {} as Localized;
  for (const locale of locales) {
    const entry = raw[locale];
    out[locale] = typeof entry === "string" ? entry.trim().slice(0, max) : "";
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
    if (blocks.length === PAGE_LIMITS.maxBlocks) break;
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

/** The pages the panel can edit, by document id. */
export const PAGE_IDS = ["vip"] as const;
export type PageId = (typeof PAGE_IDS)[number];
