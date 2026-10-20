import type { Localized } from "./i18n";

/**
 * UI chrome strings. Business content (projects, advantages) lives in
 * lib/data.ts so copy and catalogue can be edited separately.
 *
 * The founder's 2026-10-01 review replaces the specified selling copy in
 * all five languages. Unreviewed interface strings keep their wording;
 * changing a language must not change the service being described.
 */

const t = (
  az: string,
  tr: string,
  en: string,
  ka: string,
  ru: string,
): Localized => ({ az, tr, en, ka, ru });

export const dict = {
  nav: {
    projects: t("Layihələr", "Projeler", "Projects", "პროექტები", "Проекты"),
    developers: t(
      "Developerlər",
      "Geliştiriciler",
      "Developers",
      "დეველოპერები",
      "Застройщики",
    ),
    investment: t(
      "İnvestisiya",
      "Yatırım",
      "Investment",
      "ინვესტიცია",
      "Инвестиции",
    ),
    contact: t("Əlaqə", "İletişim", "Contact", "კონტაქტი", "Контакты"),
    /*
     * "Tour", no longer "VIP Tour" (2026-09-27). VIP is its own product now,
     * with its own page and the accent in the menu, and the 2026-09-26 call
     * was explicit that on the tour "VIP is just a word". Two menu items
     * both saying VIP would send a membership buyer to a travel page.
     */
    tour: t("Tur", "Tur", "Tour", "ტური", "Тур"),
    about: t("Haqqımızda", "Hakkımızda", "About us", "ჩვენ შესახებ", "О нас"),
    vip: t("VIP", "VIP", "VIP", "VIP", "VIP"),
    /** The same slot for a member whose device remembers their link. */
    myVip: t("Mənim VIP", "VIP'im", "My VIP", "ჩემი VIP", "Мой VIP"),
    whyGeorgia: t("Niyə Gürcüstan", "Neden Gürcistan", "Why Georgia", "რატომ საქართველო", "Почему Грузия"),
  },

  /** Social-bio hub, kept separate from the main site's menu copy. */
  links: {
    eyebrow: t("Gürcüstanda əmlak", "Gürcistan'da gayrimenkul", "Real estate in Georgia", "უძრავი ქონება საქართველოში", "Недвижимость в Грузии"),
    title: t("Gürcüstandakı növbəti ünvanınız", "Gürcistan'daki yeni adresiniz", "Your next place in Georgia", "თქვენი ახალი ადგილი საქართველოში", "Ваше новое место в Грузии"),
    intro: t("Layihələri kəşf edin və komandamızla birbaşa əlaqə saxlayın.", "Projeleri keşfedin ve ekibimizle doğrudan iletişime geçin.", "Explore the collection and speak directly with our team.", "აღმოაჩინეთ პროექტები და პირდაპირ დაუკავშირდით ჩვენს გუნდს.", "Изучите проекты и свяжитесь с нашей командой напрямую."),
    whatsapp: t("WhatsApp ilə yazın", "WhatsApp'tan yazın", "Message us on WhatsApp", "მოგვწერეთ WhatsApp-ზე", "Написать в WhatsApp"),
    call: t("Zəng edin", "Bizi arayın", "Call us", "დაგვირეკეთ", "Позвонить нам"),
    vip: t("VIP kolleksiya", "VIP koleksiyon", "VIP collection", "VIP კოლექცია", "VIP-коллекция"),
    tour: t("İnvestisiya turu", "Yatırım turu", "Investment tour", "საინვესტიციო ტური", "Инвестиционный тур"),
    allProjects: t("Bütün layihələr", "Tüm projeler", "All projects", "ყველა პროექტი", "Все проекты"),
    projects: t("Seçilmiş layihələr", "Seçili projeler", "Selected projects", "შერჩეული პროექტები", "Избранные проекты"),
    from: t("${price}-dən", "${price}'dan başlayan", "From ${price}", "${price}-დან", "От ${price}"),
    social: t("Sosial şəbəkələr", "Sosyal medya", "Social channels", "სოციალური ქსელები", "Социальные сети"),
    language: t("Dil", "Dil", "Language", "ენა", "Язык"),
  },

  /**
   * Titles and descriptions for the standalone routes.
   *
   * Separate from the on-page headings. A `<title>` is read in a tab, a search
   * result and a Facebook ad preview, where the brand and the city have to be
   * present because nothing around them supplies either; an `<h1>` is read
   * under a logo on a page about one subject, and repeating the brand there
   * would be noise. `lib/site.ts` carries the home page's pair.
   */
  meta: {
    linksTitle: t("Adress Realty bağlantıları", "Adress Realty bağlantıları", "Adress Realty links", "Adress Realty ბმულები", "Ссылки Adress Realty"),
    linksDescription: t("Layihələr, VIP kolleksiya, tur və əlaqə bir səhifədə.", "Projeler, VIP koleksiyon, tur ve iletişim tek sayfada.", "Projects, VIP collection, tours and direct contact in one place.", "პროექტები, VIP კოლექცია, ტური და პირდაპირი კონტაქტი ერთ გვერდზე.", "Проекты, VIP-коллекция, туры и прямая связь на одной странице."),
    projectsTitle: t(
      "Gürcüstanda investisiya layihələri",
      "Gürcistan'da yatırım projeleri",
      "Investment Projects in Georgia",
      "საინვესტიციო პროექტები საქართველოში",
      "Инвестиционные проекты в Грузии",
    ),
    projectsDescription: t(
      "Gürcüstanın premium yerləşmələrində seçilmiş layihələrin tam kataloqu: birbaşa qiymətlər, mənzil planları və gəlirliliyin real hesablaması. Alıcı üçün 0% komissiya.",
      "Gürcistan'ın premium konumlarında seçkin projelerin tam kataloğu: doğrudan fiyatlar, daire planları ve getirinin gerçek hesabı. Alıcı için %0 komisyon.",
      "The full catalogue of curated projects across Georgia's premium locations: direct prices, floor plans and a realistic return calculation. 0% commission for the buyer.",
      "შერჩეული პროექტების სრული კატალოგი საქართველოს პრემიუმ ლოკაციებზე: პირდაპირი ფასები, ბინების გეგმები და უკუგების რეალური გათვლა. 0% საკომისიო მყიდველისთვის.",
      "Полный каталог отобранных проектов в премиальных локациях Грузии: прямые цены, планировки и реальный расчёт доходности. 0% комиссии для покупателя.",
    ),
    tourTitle: t(
      "Gürcüstanda investisiya turu",
      "Gürcistan'da yatırım turu",
      "Investment tour of Georgia",
      "საინვესტიციო ტური საქართველოში",
      "Инвестиционный тур по Грузии",
    ),
    tourDescription: t(
      "Hava limanında qarşılama, seçilmiş obyektlərə şəxsi tur və hüquqi müşayiət - sənədlərin imzalanmasına qədər. Kriptovalyuta ilə ödəniş qəbul edilir.",
      "Havalimanında karşılama, seçkin birimlere özel tur ve hukuki destek - imzaya kadar. Kripto ile ödeme kabul edilir.",
      "Met at the airport, a private tour of the shortlist, and legal support all the way to the signature. Crypto payments accepted.",
      "დახვედრა აეროპორტში, რჩეული ობიექტების ექსკურსია და იურიდიული თანხლება ხელმოწერამდე. ანგარიშსწორება კრიპტოვალუტითაც.",
      "Встреча в аэропорту, частный тур по отобранным объектам и юридическое сопровождение до подписи. Принимаем оплату криптовалютой.",
    ),
    contactTitle: t(
      "Əlaqə",
      "İletişim",
      "Contact us",
      "კონტაქტი",
      "Контакты",
    ),
    contactDescription: t(
      "Tbilisi ofisi, telefonlar, WhatsApp və geri zəng forması. Bir iş günü ərzində cavab veririk, konsultasiya pulsuzdur.",
      "Tiflis ofisi, telefonlar, WhatsApp ve geri arama formu. Bir iş günü içinde dönüş yapıyoruz, danışmanlık ücretsizdir.",
      "The Tbilisi office, our phone lines, WhatsApp and a call-back form. We answer within one working day and the consultation is free.",
      "თბილისის ოფისი, ტელეფონები, WhatsApp და დარეკვის ფორმა. ვპასუხობთ ერთ სამუშაო დღეში, კონსულტაცია უფასოა.",
      "Офис в Тбилиси, телефоны, WhatsApp и форма обратного звонка. Отвечаем в течение рабочего дня, консультация бесплатна.",
    ),
    vipTitle: t(
      "VIP: açıq bazara çıxmayan layihələr",
      "VIP: açık piyasaya çıkmayan projeler",
      "VIP: projects that never reach the open market",
      "VIP: პროექტები, რომლებიც ღია ბაზარზე არ გამოდის",
      "VIP: проекты, которые не выходят на открытый рынок",
    ),
    vipDescription: t(
      "İnvestorlar üçün şəxsi üzvlük: fərdi menecer, ilkin satışlara ilk giriş və saytda dərc olunmayan layihələr. Batumi və bütün Gürcüstan.",
      "Yatırımcılar için özel üyelik: kişisel yönetici, ön satışlara ilk erişim ve sitede yayınlanmayan projeler. Batum ve tüm Gürcistan.",
      "A private membership for investors: a personal manager, first access to pre-sales and projects not listed on the site. Batumi and the whole of Georgia.",
      "პირადი წევრობა ინვესტორებისთვის: პერსონალური მენეჯერი, პირველი წვდომა წინასწარ გაყიდვებზე და საიტზე გამოუქვეყნებელი პროექტები. ბათუმი და მთელი საქართველო.",
      "Закрытое членство для инвесторов: персональный менеджер, первый доступ к предпродажам и проекты, не опубликованные на сайте. Батуми и вся Грузия.",
    ),
    aboutTitle: t("Haqqımızda", "Hakkımızda", "About us", "ჩვენ შესახებ", "О нас"),
    whyGeorgiaTitle: t(
      "Niyə Gürcüstan: Tbilisi, Batumi və bütün ölkə",
      "Neden Gürcistan: Tiflis, Batum ve tüm ülke",
      "Why Georgia: Tbilisi, Batumi and the whole country",
      "რატომ საქართველო: თბილისი, ბათუმი და მთელი ქვეყანა",
      "Почему Грузия: Тбилиси, Батуми и вся страна",
    ),
    // The page's own lead, shortened; as qualitative as the page itself.
    whyGeorgiaDescription: t(
      "Gürcüstanda ev harada almalı: il boyu yaşayan paytaxt Tbilisi, dəniz şəhəri Batumi, dağlar və şərab bölgəsi. Hər yerin kimə uyğun olduğunu danışırıq.",
      "Gürcistan'da nereden ev alınır: yıl boyu yaşayan başkent Tiflis, sahil şehri Batum, dağlar ve şarap bölgesi. Her yerin kime uyduğunu anlatıyoruz.",
      "Where to buy a home in Georgia: Tbilisi, the capital that lives all year, Batumi on the Black Sea, the mountains and the wine country. Which place suits which buyer.",
      "სად ვიყიდოთ სახლი საქართველოში: თბილისი, დედაქალაქი, რომელიც მთელი წელი ცოცხლობს, ზღვისპირა ბათუმი, მთა და ღვინის მხარე. რომელი ადგილი რომელ მყიდველს უხდება.",
      "Где купить жильё в Грузии: Тбилиси, столица, которая живёт круглый год, приморский Батуми, горы и винный край. Какое место какому покупателю подходит.",
    ),
    /*
     * Every claim here is one the site's own description already makes
     * (`siteMeta` in lib/site.ts). The page's words are the panel's; this
     * stays in the repo because a search snippet is not page copy.
     */
    aboutDescription: t(
      "Adress Realty - bütün Gürcüstan üzrə premium daşınmaz əmlak və investisiya agentliyi: seçilmiş layihələr, developerlərdən birbaşa qiymətlər, alıcı üçün 0% komissiya və tam hüquqi dəstək.",
      "Adress Realty - tüm Gürcistan'da premium gayrimenkul ve yatırım ajansı: seçkin projeler, geliştiricilerden doğrudan fiyatlar, alıcı için %0 komisyon ve eksiksiz hukuki destek.",
      "Adress Realty is a premium real estate and investment agency working across Georgia: curated projects, direct developer prices, 0% commission for the buyer and full legal support.",
      "Adress Realty - პრემიუმ უძრავი ქონების და საინვესტიციო სააგენტო მთელ საქართველოში: შერჩეული პროექტები, პირდაპირი ფასები დეველოპერებისგან, 0% საკომისიო მყიდველისთვის და სრული იურიდიული მხარდაჭერა.",
      "Adress Realty - премиальное агентство недвижимости и инвестиций по всей Грузии: отобранные проекты, прямые цены от застройщиков, 0% комиссии для покупателя и полное юридическое сопровождение.",
    ),
  },

  header: {
    openMenu: t(
      "Menyunu aç",
      "Menüyü aç",
      "Open menu",
      "მენიუს გახსნა",
      "Открыть меню",
    ),
    closeMenu: t(
      "Menyunu bağla",
      "Menüyü kapat",
      "Close menu",
      "მენიუს დახურვა",
      "Закрыть меню",
    ),
    home: t(
      "Ana səhifə",
      "Ana sayfa",
      "Home",
      "მთავარი გვერდი",
      "Главная страница",
    ),
    language: t("Dil", "Dil", "Language", "ენა", "Язык"),
    /** Announced on the theme toggle: the mode it will switch *to*. */
    lightMode: t(
      "İşıqlı rejim",
      "Açık tema",
      "Light mode",
      "ნათელი რეჟიმი",
      "Светлая тема",
    ),
    darkMode: t(
      "Qaranlıq rejim",
      "Koyu tema",
      "Dark mode",
      "მუქი რეჟიმი",
      "Тёмная тема",
    ),
    whatsappConsult: t(
      "WhatsApp konsultasiyası",
      "WhatsApp danışmanlığı",
      "WhatsApp consultation",
      "WhatsApp კონსულტაცია",
      "Консультация в WhatsApp",
    ),
  },

  hero: {
    eyebrow: t(
      "Premium İnvestisiya Agentliyi",
      "Premium Yatırım Ajansı",
      "Premium Real Estate & Investment Agency",
      "პრემიუმ უძრავი ქონების სააგენტო",
      "Премиальное инвестиционное агентство",
    ),
    /**
     * Appended to the eyebrow from sm upwards; dropped on phones.
     *
     * The country, not two cities. The agency works every premium location in
     * Georgia — Gudauri, Bakuriani, Kakheti, Shekvetili — and naming the two
     * it happens to hold stock in today told an investor looking at a ski
     * chalet that they were on the wrong site.
     */
    eyebrowPlaces: t(
      "Gürcüstan",
      "Gürcistan",
      "Georgia",
      "საქართველო",
      "Грузия",
    ),
    /**
     * The founder's review includes buyers looking for a home as well as
     * investors. A promised yield excluded the first group and implied a
     * return before any apartment had been assessed. Purchase terms stay
     * specific to the project rather than promising every buyer installments.
     */
    title: t(
      "Gürcüstanda investisiya və yaşayış üçün daşınmaz əmlak",
      "Gürcistan’da yatırım ve yaşam için gayrimenkul",
      "Real estate in Georgia for investment and living",
      "უძრავი ქონება საქართველოში ინვესტიციისა და საცხოვრებლად",
      "Недвижимость для инвестиций и жизни в Грузии",
    ),
    subtitle: t(
      "Tbilisi, Batumi və Gürcüstanın digər bölgələrində layihələr seçirik. Birbaşa developer qiymətləri, alıcı üçün 0% komissiya və sövdələşmənin tam müşayiəti.",
      "Tiflis, Batum ve Gürcistan’ın diğer bölgelerindeki projeleri seçiyoruz. Doğrudan geliştirici fiyatları, alıcı için %0 komisyon ve işlem sürecinin baştan sona takibi.",
      "We select projects in Tbilisi, Batumi and other locations across Georgia. Direct developer prices, 0% buyer commission and full transaction support.",
      "ვარჩევთ პროექტებს თბილისში, ბათუმსა და საქართველოს სხვა ლოკაციებში. დეველოპერის პირდაპირი ფასები, მყიდველისთვის 0% საკომისიო და გარიგების სრული მხარდაჭერა.",
      "Подбираем проекты в Тбилиси, Батуми и других локациях по всей Грузии. Прямые цены от застройщиков, 0% комиссии для покупателя и полное сопровождение сделки.",
    ),
    statCommission: t(
      "alıcı üçün komissiya",
      "alıcı için komisyon",
      "commission for the buyer",
      "საკომისიო მყიდველისთვის",
      "комиссия для покупателя",
    ),
    statUnits: t(
      "seçilmiş obyekt",
      "seçkin birim",
      "curated units",
      "შერჩეული ბინა",
      "отобранных квартир",
    ),
    statDevelopers: t(
      "tərəfdaş developer",
      "iş ortağı geliştirici",
      "partner developers",
      "პარტნიორი დეველოპერი",
      "партнёров-застройщиков",
    ),
    scrollCta: t(
      "Portfelə baxın",
      "Portföye göz atın",
      "Browse the portfolio",
      "პორტფელის დათვალიერება",
      "Посмотреть портфель",
    ),
    /**
     * The hero's two-faced search card, `components/site/hero-engine.tsx`.
     *
     * Only two strings are new. The tabs say what the menu says
     * (`nav.projects`, `nav.tour`) and the tour face is the tour section's
     * own title and step names, so the engine can never describe the tour
     * in words the page it links to does not use.
     */
    engineLabel: t(
      "Nə axtarırsınız?",
      "Ne arıyorsunuz?",
      "What are you looking for?",
      "რას ეძებთ?",
      "Что вы ищете?",
    ),
    /*
     * No "VIP" on the tour since 2026-09-27: VIP is its own product with its
     * own face on this card, and the call was explicit that on the tour the
     * word was only a word.
     */
    tourCta: t(
      "Turu sifariş edin",
      "Turu ayırtın",
      "Book a tour",
      "დაჯავშნეთ ტური",
      "Забронируйте тур",
    ),
    /** The search card's VIP face: its button. */
    vipCta: t(
      "VIP kolleksiyası",
      "VIP koleksiyonu",
      "The VIP collection",
      "VIP კოლექცია",
      "VIP-коллекция",
    ),
  },

  search: {
    /**
     * "Location", not "City".
     *
     * The copy was ahead of the data here: the control said Location while
     * the code behind it held a two-member `City` union. It is an open set
     * now, filled from the portfolio itself, so Gudauri and Shekvetili can
     * appear in a control that was never going to call them cities.
     */
    location: t("Yerləşmə", "Konum", "Location", "ლოკაცია", "Локация"),
    status: t("Status", "Durum", "Status", "სტატუსი", "Статус"),
    budget: t("Büdcə", "Bütçe", "Budget", "ბიუჯეტი", "Бюджет"),
    submit: t("Axtar", "Ara", "Search", "ძიება", "Найти"),
  },

  filters: {
    anyLocation: t(
      "Bütün yerləşmələr",
      "Tüm konumlar",
      "All locations",
      "ყველა ლოკაცია",
      "Все локации",
    ),
    anyStatus: t(
      "İstənilən status",
      "Tüm durumlar",
      "Any status",
      "ნებისმიერი სტატუსი",
      "Любой статус",
    ),
    anyBudget: t(
      "İstənilən büdcə",
      "Tüm bütçeler",
      "Any budget",
      "ნებისმიერი ბიუჯეტი",
      "Любой бюджет",
    ),
    under100: t(
      "$100,000-a qədər",
      "$100,000'a kadar",
      "Up to $100,000",
      "$100,000-მდე",
      "До $100,000",
    ),
    between: t(
      "$100,000 – $200,000",
      "$100,000 – $200,000",
      "$100,000 – $200,000",
      "$100,000 – $200,000",
      "$100,000 – $200,000",
    ),
    over200: t(
      "$200,000-dan",
      "$200,000'dan",
      "From $200,000",
      "$200,000-დან",
      "От $200,000",
    ),
  },

  /**
   * Legacy only. Nothing on the site reads these to render a page.
   *
   * Locations are a broker-written five-language field now, not a union of
   * two keys. These two entries stay because documents written before that
   * change are still in Firestore holding `city: "tbilisi"`, and
   * `parseProjectDoc` promotes such a document to a real `location` using
   * exactly these words — so an unedited project keeps the spelling the site
   * has always shown it under, in all five languages.
   *
   * Safe to delete once every project document has been saved from the panel
   * at least once.
   */
  legacyCities: {
    tbilisi: t("Tbilisi", "Tiflis", "Tbilisi", "თბილისი", "Тбилиси"),
    batumi: t("Batumi", "Batum", "Batumi", "ბათუმი", "Батуми"),
  },

  statuses: {
    construction: t(
      "Tikilir",
      "İnşaat halinde",
      "Under construction",
      "მშენებარე",
      "Строится",
    ),
    completed: t("Hazır", "Tamamlandı", "Completed", "დასრულებული", "Сдан"),
  },

  /**
   * Legacy only, for the same reason as `legacyCities`.
   *
   * A floor plan carries a name the broker writes — "Studio with a sea
   * panorama", "Villa type B" — rather than one of five generic keys. These
   * five words are what a plan stored as `type: "oneBed"` is promoted to on
   * read, and what the leads table falls back to when it is showing an
   * enquiry recorded before the change.
   */
  legacyUnitTypes: {
    studio: t("Studiya", "Stüdyo", "Studio", "სტუდიო", "Студия"),
    oneBed: t("1+1", "1+1", "1+1", "1+1", "1+1"),
    twoBed: t("2+1", "2+1", "2+1", "2+1", "2+1"),
    threeBed: t("3+1", "3+1", "3+1", "3+1", "3+1"),
    penthouse: t(
      "Pentxaus",
      "Çatı katı",
      "Penthouse",
      "პენტჰაუსი",
      "Пентхаус",
    ),
  },

  projects: {
    eyebrow: t(
      "Seçilmiş layihələr",
      "Seçilmiş projeler",
      "Selected projects",
      "შერჩეული პროექტები",
      "Отобранные проекты",
    ),
    title: t(
      "Seçim meyarlarımızdan keçən layihələr",
      "Seçim kriterlerimizden geçen projeler",
      "Projects that pass our selection process",
      "პროექტები, რომლებიც ჩვენს შერჩევის კრიტერიუმებს გადიან",
      "Проекты, которые проходят наш отбор",
    ),
    description: t(
      "Seçimimizə yalnız developer, lokasiya və alış şərtləri tərəfimizdən yoxlanılmış layihələri daxil edirik. Hər mənzil üzrə birbaşa qiyməti və təxmini gəlir potensialını göstəririk.",
      "Portföyümüze yalnızca geliştiricisi, konumu ve satın alma koşulları tarafımızdan incelenen projeleri dahil ediyoruz. Her daire için doğrudan fiyatı ve tahmini getiri potansiyelini gösteriyoruz.",
      "We include only projects that have passed our review of the developer, location and purchase terms. For each apartment, we show the direct price and estimated return potential.",
      "შერჩევაში მხოლოდ იმ პროექტებს ვამატებთ, რომელთა დეველოპერი, ლოკაცია და შეძენის პირობები ჩვენ მიერ არის შემოწმებული. თითოეული ბინისთვის გაჩვენებთ პირდაპირ ფასსა და სავარაუდო შემოსავლის პოტენციალს.",
      "Мы включаем в подборку только проекты после проверки застройщика, локации и условий покупки. По каждой квартире показываем прямую цену и расчёт потенциальной доходности.",
    ),
    /** {n} = matches, {total} = catalogue size */
    found: t(
      "{total} layihədən {n} tapıldı",
      "{total} projeden {n} tanesi bulundu",
      "{n} of {total} projects found",
      "ნაპოვნია {n} პროექტი {total}-დან",
      "Найдено {n} из {total} проектов",
    ),
    clearFilter: t(
      "Filtri təmizlə",
      "Filtreyi temizle",
      "Clear filters",
      "ფილტრის გასუფთავება",
      "Сбросить фильтр",
    ),
    emptyTitle: t(
      "Bu parametrlərlə layihə tapılmadı",
      "Bu parametrelerle proje bulunamadı",
      "No projects match these filters",
      "ამ პარამეტრებით პროექტი ვერ მოიძებნა",
      "По этим параметрам проектов не найдено",
    ),
    emptyBody: t(
      "Portfelin böyük hissəsi qapalıdır və saytda dərc olunmur. Bizə yazın - büdcənizə uyğun variantları göndərək.",
      "Portföyün büyük bölümü kapalıdır ve sitede yayınlanmaz. Bize yazın - bütçenize uygun seçenekleri gönderelim.",
      "A large part of the portfolio is off-market and never published here. Message us and we will send options matched to your budget.",
      "პორტფელის დიდი ნაწილი დახურულია და საიტზე არ ქვეყნდება. მოგვწერეთ და თქვენს ბიუჯეტზე მორგებულ ვარიანტებს გამოგიგზავნით.",
      "Большая часть портфеля закрыта и на сайте не публикуется. Напишите нам - пришлём варианты под ваш бюджет.",
    ),
    showAll: t(
      "Bütün layihələri göstər",
      "Tüm projeleri göster",
      "Show all projects",
      "ყველა პროექტის ჩვენება",
      "Показать все проекты",
    ),
    /**
     * Nothing published at all, as opposed to nothing matching a filter.
     *
     * Two different facts, and `emptyTitle` states the wrong one when there
     * are no filters to adjust. The body underneath is shared on purpose:
     * "most of the portfolio is off-market, write to us" is true either way
     * and turns an empty page into a conversation rather than an apology.
     */
    portfolioEmptyTitle: t(
      "Portfel yenilənir",
      "Portföy güncelleniyor",
      "The portfolio is being updated",
      "პორტფელი ახლდება",
      "Портфель обновляется",
    ),
    /**
     * The catalogue heading, on `/[locale]/projects`.
     *
     * Its own wording rather than the home page's: that one is introducing a
     * selection to somebody who arrived to look at a brand, this one is the
     * top of a list somebody arrived at from an advertisement for the list.
     */
    catalogueTitle: t(
      "Layihələr",
      "Projeler",
      "Projects",
      "პროექტები",
      "Проекты",
    ),
    catalogueDescription: t(
      "Lokasiyanı, layihənin statusunu və büdcəni seçin. Hər layihə səhifəsində başlanğıc qiyməti, əsas məlumatlar və mövcud planlaşdırmalar göstərilir.",
      "Konum, proje durumu ve bütçenizi seçin. Her proje sayfasında başlangıç fiyatı, temel bilgiler ve mevcut planlar yer alır.",
      "Choose a location, project status and budget. Each project page includes the starting price, key details and available layouts.",
      "აირჩიეთ ლოკაცია, პროექტის სტატუსი და ბიუჯეტი. თითოეული პროექტის გვერდზე მითითებულია საწყისი ფასი, ძირითადი ინფორმაცია და ხელმისაწვდომი გეგმარებები.",
      "Выберите локацию, статус проекта и бюджет. В карточке каждого проекта указаны стартовая цена, основные параметры и доступные планировки.",
    ),
  },

  card: {
    noAvailability: t("Hazırda mövcud deyil", "Şu anda müsait değil", "Currently unavailable", "ამჟამად თავისუფალი არ არის", "Сейчас недоступно"),
    priceOnRequest: t("Qiymət sorğu ilə", "Fiyat talep üzerine", "Price on request", "ფასი მოთხოვნით", "Цена по запросу"),
    startingPrice: t(
      "Başlanğıc qiymət",
      "Başlangıç fiyatı",
      "Starting price",
      "საწყისი ფასი",
      "Стартовая цена",
    ),
    /** {v} = formatted amount */
    perSqm: t(
      "{v} / m²-dən",
      "{v} / m² başlangıç",
      "from {v} / m²",
      "{v} / მ²-დან",
      "от {v} / м²",
    ),
    /** {v} = area in m² */
    minArea: t(
      "minimum {v} m²",
      "minimum {v} m²",
      "from {v} m²",
      "მინიმუმ {v} მ²",
      "от {v} м²",
    ),
    /** Row label for the yield figure. Always framed as an estimate. */
    /** The building's market rate per square metre, as a figure's label. */
    perSqmLabel: t(
      "1 m² qiyməti",
      "m² fiyatı",
      "Price per m²",
      "კვ.მ ფასი",
      "Цена за м²",
    ),
    roiLabel: t(
      "Təxmini gəlirlilik",
      "Tahmini getiri",
      "Est. ROI",
      "სავარაუდო ROI",
      "Ожид. доходность",
    ),
    /** Follows the ROI figure: "~12% / annual". */
    roiPeriod: t("illik", "yıllık", "annual", "წლიური", "годовых"),
    layouts: t(
      "Mənzil tipləri",
      "Daire tipleri",
      "Layouts",
      "ბინის ტიპები",
      "Планировки",
    ),
    /** {y} year, {q} arabic quarter, {r} roman quarter */
    handover: t(
      "{r} rüb {y}",
      "{y} {r}. çeyrek",
      "Q{q} {y}",
      "{y} · {r} კვარტალი",
      "{r} квартал {y}",
    ),
    delivered: t(
      "Təhvil verilib",
      "Teslim edildi",
      "Delivered",
      "ჩაბარებული",
      "Сдан",
    ),
    cta: t(
      "Mənzillərə və qiymətlərə baxış",
      "Daireleri ve fiyatları gör",
      "View Units & Prices",
      "ბინების და ფასების ნახვა",
      "Смотреть планировки и цены",
    ),
    /** Prefilled WhatsApp text. {project} and {location} are substituted. */
    enquiry: t(
      "Salam! {project} layihəsi ({location}) ilə maraqlanıram. Detalları və boş mənzilləri göndərə bilərsinizmi?",
      "Merhaba! {project} projesiyle ({location}) ilgileniyorum. Detayları ve boş daireleri gönderebilir misiniz?",
      "Hello! I am interested in the {project} project ({location}). Could you send the details and available units?",
      "გამარჯობა! დამაინტერესა პროექტი {project} ({location}). შეგიძლიათ გამომიგზავნოთ დეტალები და თავისუფალი ბინები?",
      "Здравствуйте! Интересует проект {project} ({location}). Можете прислать детали и свободные квартиры?",
    ),
  },

  why: {
    eyebrow: t(
      "Niyə Adress Realty",
      "Neden Adress Realty",
      "Why Adress Realty",
      "რატომ Adress Realty",
      "Почему Adress Realty",
    ),
    title: t(
      "Biz konkret developeri deyil, alıcının maraqlarını təmsil edirik",
      "Belirli bir geliştiriciyi değil, alıcının çıkarlarını temsil ediyoruz",
      "We represent the buyer, not a specific developer",
      "ჩვენ ვიცავთ მყიდველის ინტერესებს და არა კონკრეტული დეველოპერის ინტერესებს",
      "Мы представляем интересы покупателя, а не конкретного застройщика",
    ),
    description: t(
      "Biz bir layihəyə və ya bir developerə bağlı deyilik. Buna görə bazardakı təklifləri müqayisə edib məqsəd və büdcənizə ən uyğun variantları seçə bilirik.",
      "Tek bir projeye veya geliştiriciye bağlı değiliz. Bu sayede piyasadaki seçenekleri karşılaştırıp hedeflerinize ve bütçenize en uygun olanları seçebiliyoruz.",
      "We are not tied to a single project or developer. This allows us to compare the market and select options that best match your goals and budget.",
      "ჩვენ არ ვართ მიბმული ერთ პროექტზე ან დეველოპერზე. ამიტომ შეგვიძლია შევადაროთ ბაზრის შეთავაზებები და შევარჩიოთ ის ვარიანტები, რომლებიც ყველაზე მეტად შეესაბამება თქვენს მიზნებსა და ბიუჯეტს.",
      "Мы не привязаны к одному проекту или застройщику. Поэтому можем сравнивать предложения рынка и выбирать то, что лучше соответствует вашим целям и бюджету.",
    ),
  },

  /**
   * The partners strip (2026-09-27). Who the partners are is panel data
   * (`lib/partners.ts`); these are the heading and the five type names.
   */
  partners: {
    eyebrow: t("Tərəfdaşlar", "İş ortakları", "Partners", "პარტნიორები", "Партнёры"),
    description: t(
      "Tur, hüquq və maliyyə üzrə birlikdə işlədiyimiz şirkətlər.",
      "Tur, hukuk ve finans alanında birlikte çalıştığımız şirketler.",
      "The companies we work with on tours, legal matters and finance.",
      "კომპანიები, რომლებთანაც ტურებზე, იურიდიულ და ფინანსურ საკითხებზე ვმუშაობთ.",
      "Компании, с которыми мы работаем по турам, юридическим и финансовым вопросам.",
    ),
    /** On /tour, above the tour operators. */
    tourTitle: t(
      "Turu birlikdə təşkil edirik",
      "Turu birlikte düzenliyoruz",
      "The tour is run together with",
      "ტურს ერთად ვაწყობთ",
      "Тур мы организуем вместе с",
    ),
    types: {
      tour: t("Tur", "Tur", "Tours", "ტური", "Туры"),
      legal: t("Hüquq", "Hukuk", "Legal", "იურიდიული", "Юридические услуги"),
      finance: t("Maliyyə", "Finans", "Finance", "ფინანსები", "Финансы"),
      management: t(
        "Əmlakın idarəsi",
        "Mülk yönetimi",
        "Property management",
        "ქონების მართვა",
        "Управление недвижимостью",
      ),
      other: t("Tərəfdaş", "Ortak", "Partner", "პარტნიორი", "Партнёр"),
    },
  },

  /**
   * The brokers (2026-09-27): the words around them. Who they are is panel
   * data (`lib/brokers.ts`). Phrased so no count is needed - a project may
   * have one broker or three.
   */
  brokers: {
    projectTitle: t(
      "Kiminlə danışacaqsınız",
      "Kiminle konuşacaksınız",
      "Who you will talk to",
      "ვისთან ისაუბრებთ",
      "С кем вы будете говорить",
    ),
    teamTitle: t("Komandamız", "Ekibimiz", "Our team", "ჩვენი გუნდი", "Наша команда"),
    languages: t("Dillər", "Diller", "Languages", "ენები", "Языки"),
    /** The call-back form's optional question. */
    choose: t(
      "Kim sizinlə əlaqə saxlasın?",
      "Size kim ulaşsın?",
      "Who should contact you?",
      "ვინ დაგიკავშირდეთ?",
      "Кто с вами свяжется?",
    ),
  },

  /**
   * The VIP page's interface: buttons, labels, the form and the personal
   * link's greeting. The page's own words - title, benefits, steps - are
   * panel content with their defaults in `lib/pages.ts`.
   */
  vip: {
    requestAccess: t(
      "Giriş istə",
      "Erişim iste",
      "Request access",
      "წვდომის მოთხოვნა",
      "Запросить доступ",
    ),
    bankDetails: t(
      "Bank rekvizitləri (PDF)",
      "Banka bilgileri (PDF)",
      "Bank details (PDF)",
      "საბანკო რეკვიზიტები (PDF)",
      "Банковские реквизиты (PDF)",
    ),
    /** Beside the number of VIP projects - phrased so no plural is needed. */
    inCollection: t(
      "Kolleksiyada",
      "Koleksiyonda",
      "In the collection",
      "კოლექციაში",
      "В коллекции",
    ),
    priceRange: t(
      "Qiymət diapazonu",
      "Fiyat aralığı",
      "Price range",
      "ფასის დიაპაზონი",
      "Диапазон цен",
    ),
    /** On every blurred card, where the name would be. */
    locked: t(
      "Şəxsi linklə açılır",
      "Kişisel bağlantıyla açılır",
      "Opens with your personal link",
      "იხსნება პერსონალური ბმულით",
      "Открывается по персональной ссылке",
    ),
    /** When no project is marked VIP yet. No count, no promise of a date. */
    collectionEmpty: t(
      "Kolleksiyaya mütəmadi olaraq yeni qapalı təkliflər əlavə olunur. Hazırda hansı layihələrin əlçatan olduğunu menecerinizdən dəqiqləşdirin.",
      "Koleksiyona düzenli olarak yeni özel teklifler eklenir. Şu anda hangi projelerin açık olduğunu danışmanınıza sorun.",
      "New private offers are regularly added to the collection. Ask your manager which projects are currently available.",
      "კოლექციას რეგულარულად ემატება ახალი დახურული შეთავაზებები. ჰკითხეთ მენეჯერს, რომელი პროექტებია ამჟამად ხელმისაწვდომი.",
      "Новые закрытые предложения регулярно добавляются в коллекцию. Уточните у менеджера, какие проекты доступны сейчас.",
    ),
    /** The short form at the top, for visitors arriving from an ad (2026-10-20). */
    quickTitle: t(
      "Nömrənizi qoyun, sizə zəng edək",
      "Numaranızı bırakın, sizi arayalım",
      "Leave your number and we will call you",
      "დატოვეთ ნომერი და დაგიკავშირდებით",
      "Оставьте номер, и мы вам позвоним",
    ),
    quickSubmit: t(
      "Mənə zəng edin",
      "Beni arayın",
      "Call me back",
      "დამიკავშირდით",
      "Перезвоните мне",
    ),
    nameOptional: t(
      "Ad (istəyə görə)",
      "Ad (isteğe bağlı)",
      "Name (optional)",
      "სახელი (არასავალდებულო)",
      "Имя (необязательно)",
    ),
    formTitle: t(
      "Giriş istəyin və ya ödənişi təsdiqləyin",
      "Erişim isteyin ya da ödemeyi bildirin",
      "Request access or confirm your payment",
      "მოითხოვეთ წვდომა ან დაადასტურეთ გადახდა",
      "Запросите доступ или подтвердите оплату",
    ),
    intentLabel: t("Siz", "Siz", "You", "თქვენ", "Вы"),
    intentRequest: t(
      "Giriş istəyirəm",
      "Erişim istiyorum",
      "I want access",
      "მინდა წვდომა",
      "Хочу доступ",
    ),
    intentPaid: t(
      "Ödəniş etmişəm",
      "Ödeme yaptım",
      "I have paid",
      "გადავიხადე",
      "Я оплатил(а)",
    ),
    payerName: t(
      "Ödənişin təyinatındakı ad",
      "Ödeme açıklamasındaki ad",
      "Name in the payment purpose",
      "სახელი გადარიცხვის დანიშნულებაში",
      "Имя в назначении платежа",
    ),
    payerNameHint: t(
      "Köçürməni tapmağımız üçün, bankda yazdığınız kimi",
      "Havaleyi bulabilmemiz için, bankada yazdığınız gibi",
      "As you wrote it at the bank, so we can find the transfer",
      "როგორც ბანკში დაწერეთ, რომ გადარიცხვა ვიპოვოთ",
      "Как вы указали в банке, чтобы мы нашли перевод",
    ),
    successRequest: t(
      "Menecer bir iş günü ərzində sizinlə əlaqə saxlayacaq və üzvlüyü izah edəcək.",
      "Yöneticiniz bir iş günü içinde size ulaşacak ve üyeliği anlatacak.",
      "Your manager will be in touch within one working day to explain the membership.",
      "მენეჯერი ერთ სამუშაო დღეში დაგიკავშირდებათ და წევრობას აგიხსნით.",
      "Менеджер свяжется с вами в течение рабочего дня и расскажет о членстве.",
    ),
    successPaid: t(
      "Təşəkkür edirik. Köçürməni yoxlayıb bir iş günü ərzində şəxsi linkinizi göndərəcəyik.",
      "Teşekkürler. Havaleyi kontrol edip bir iş günü içinde kişisel bağlantınızı göndereceğiz.",
      "Thank you. We will check the transfer and send your personal link within one working day.",
      "გმადლობთ. გადარიცხვას შევამოწმებთ და პერსონალურ ბმულს ერთ სამუშაო დღეში გამოგიგზავნით.",
      "Спасибо. Мы проверим перевод и пришлём вашу персональную ссылку в течение рабочего дня.",
    ),
    /** What the office reads, in the visitor's language, beside the placement. */
    messageRequest: t(
      "VIP: giriş istəyirəm.",
      "VIP: erişim istiyorum.",
      "VIP: I would like access.",
      "VIP: მინდა წვდომა.",
      "VIP: хочу получить доступ.",
    ),
    messagePaid: t(
      "VIP: ödəniş etmişəm. Təyinatdakı ad: {name}.",
      "VIP: ödeme yaptım. Açıklamadaki ad: {name}.",
      "VIP: I have paid. Name in the payment purpose: {name}.",
      "VIP: გადავიხადე. სახელი დანიშნულებაში: {name}.",
      "VIP: я оплатил(а). Имя в назначении платежа: {name}.",
    ),
    /* The member's personal link, /[locale]/vip/{id}. */
    personalEyebrow: t(
      "Adress Realty VIP",
      "Adress Realty VIP",
      "Adress Realty VIP",
      "Adress Realty VIP",
      "Adress Realty VIP",
    ),
    personalTitle: t(
      "{name}, VIP kolleksiyanız",
      "{name}, VIP koleksiyonunuz",
      "{name}, your VIP collection",
      "{name}, თქვენი VIP კოლექცია",
      "{name}, ваша VIP-коллекция",
    ),
    personalTitleAnon: t(
      "VIP kolleksiyanız",
      "VIP koleksiyonunuz",
      "Your VIP collection",
      "თქვენი VIP კოლექცია",
      "Ваша VIP-коллекция",
    ),
    personalLead: t(
      "Kolleksiyadakı hər layihə adı, qiymətləri və planları ilə. Yeni layihələr əlavə olunduqca burada görünür.",
      "Koleksiyondaki her proje adı, fiyatları ve planlarıyla. Yeni projeler eklendikçe burada görünür.",
      "Every project in the collection, with its name, prices and floor plans. New projects appear here as they are added.",
      "კოლექციის ყველა პროექტი სახელით, ფასებით და გეგმებით. ახალი პროექტები აქ დამატებისთანავე გამოჩნდება.",
      "Все проекты коллекции с названиями, ценами и планировками. Новые проекты появляются здесь по мере добавления.",
    ),
    personalEmpty: t(
      "Kolleksiya yenilənir. Yeni layihələr açılanda menecer sizə xəbər verəcək.",
      "Koleksiyon güncelleniyor. Yeni projeler açıldığında yöneticiniz size haber verecek.",
      "The collection is being refreshed. Your manager will let you know when new projects open.",
      "კოლექცია ახლდება. ახალი პროექტების გახსნისას მენეჯერი შეგატყობინებთ.",
      "Коллекция обновляется. Менеджер сообщит, когда откроются новые проекты.",
    ),
    managerCta: t(
      "Menecerə yazın",
      "Yöneticinize yazın",
      "Write to your manager",
      "მისწერეთ მენეჯერს",
      "Написать менеджеру",
    ),
    managerMessage: t(
      "Salam, VIP kolleksiyama baxıram.",
      "Merhaba, VIP koleksiyonuma bakıyorum.",
      "Hello, I am looking at my VIP collection.",
      "გამარჯობა, ჩემს VIP კოლექციას ვათვალიერებ.",
      "Здравствуйте, я смотрю свою VIP-коллекцию.",
    ),
    /**
     * What the panel puts in the WhatsApp message with a new member link, in
     * the member's language. No price and no project names: the link is
     * the whole message.
     */
    managerTitle: t(
      "Şəxsi meneceriniz",
      "Kişisel yöneticiniz",
      "Your personal manager",
      "თქვენი პირადი მენეჯერი",
      "Ваш персональный менеджер",
    ),
    managerWrite: t(
      "{name} ilə əlaqə",
      "{name} ile iletişim",
      "Write to {name}",
      "დაუკავშირდით: {name}",
      "Связаться: {name}",
    ),
    /** To the office's WhatsApp: the member names their manager. */
    managerAsk: t(
      "Salam, mən VIP üzvüyəm{member}. Zəhmət olmasa, məni menecerim {manager} ilə əlaqələndirin.",
      "Merhaba, VIP üyesiyim{member}. Lütfen beni yöneticim {manager} ile görüştürün.",
      "Hello, I am a VIP member{member}. Please connect me with my manager, {manager}.",
      "გამარჯობა, VIP წევრი ვარ{member}. გთხოვთ, დამაკავშიროთ ჩემს მენეჯერთან: {manager}.",
      "Здравствуйте, я VIP-клиент{member}. Пожалуйста, свяжите меня с моим менеджером: {manager}.",
    ),
    /** From the office to each member when a project joins the collection. */
    newProject: t(
      "Salam{name}! Adress Realty VIP kolleksiyanıza yeni layihə əlavə olundu: {project}. Baxın: {link}",
      "Merhaba{name}! Adress Realty VIP koleksiyonunuza yeni bir proje eklendi: {project}. İnceleyin: {link}",
      "Hello{name}! A new project has been added to your Adress Realty VIP collection: {project}. Take a look: {link}",
      "გამარჯობა{name}! თქვენს Adress Realty-ის VIP კოლექციას ახალი პროექტი დაემატა: {project}. ნახეთ: {link}",
      "Здравствуйте{name}! В вашу VIP-коллекцию Adress Realty добавлен новый проект: {project}. Посмотреть: {link}",
    ),
    invite: t(
      "Salam{name}! Adress Realty VIP kolleksiyanıza şəxsi link: {link}",
      "Merhaba{name}! Adress Realty VIP koleksiyonunuza kişisel bağlantınız: {link}",
      "Hello{name}! Here is your personal link to the Adress Realty VIP collection: {link}",
      "გამარჯობა{name}! თქვენი პერსონალური ბმული Adress Realty-ის VIP კოლექციაზე: {link}",
      "Здравствуйте{name}! Ваша персональная ссылка на VIP-коллекцию Adress Realty: {link}",
    ),
    revokedTitle: t(
      "Bu link artıq aktiv deyil",
      "Bu bağlantı artık geçerli değil",
      "This link is no longer active",
      "ეს ბმული აღარ არის აქტიური",
      "Эта ссылка больше не действует",
    ),
    revokedText: t(
      "Yeni link üçün menecerinizə yazın.",
      "Yeni bir bağlantı için yöneticinize yazın.",
      "Write to your manager for a new one.",
      "ახალი ბმულისთვის მისწერეთ მენეჯერს.",
      "Напишите менеджеру, чтобы получить новую.",
    ),
  },

  /**
   * The About page. Only its heading lives here for now: the rest of the page
   * is the hero's and Why Us's copy, reused until the client's text arrives.
   */
  /** "Why Georgia" (2026-09-27): the words that are interface, not copy - see lib/pages.ts. */
  whyGeorgia: {
    places: {
      georgia: t("Gürcüstan", "Gürcistan", "Georgia", "საქართველო", "Грузия"),
      tbilisi: t("Tbilisi", "Tiflis", "Tbilisi", "თბილისი", "Тбилиси"),
      batumi: t("Batumi", "Batum", "Batumi", "ბათუმი", "Батуми"),
    },
    /** The link under each place; the count is set beside it. */
    projectsIn: {
      georgia: t("Bütün layihələr", "Tüm projeler", "All projects", "ყველა პროექტი", "Все проекты"),
      tbilisi: t("Tbilisidəki layihələr", "Tiflis'teki projeler", "Projects in Tbilisi", "პროექტები თბილისში", "Проекты в Тбилиси"),
      batumi: t("Batumidəki layihələr", "Batum'daki projeler", "Projects in Batumi", "პროექტები ბათუმში", "Проекты в Батуми"),
    },
    facts: t("Rəqəmlərlə", "Rakamlarla", "In figures", "ციფრებში", "В цифрах"),
  },

  developers: {
    eyebrow: t(
      "Etibarlı tərəfdaşlar",
      "Güvenilir iş ortakları",
      "Trusted development partners",
      "სანდო პარტნიორები",
      "Надёжные партнёры",
    ),
    description: t(
      "Gürcüstanın aparıcı developer şirkətləri ilə birbaşa tərəfdaşlıq müqavilələri əsasında işləyirik.",
      "Gürcistan'ın önde gelen geliştirici şirketleriyle doğrudan iş ortaklığı sözleşmeleriyle çalışıyoruz.",
      "We work with Georgia's leading development companies under direct partnership agreements.",
      "ვმუშაობთ საქართველოს წამყვან დეველოპერულ კომპანიებთან პირდაპირი პარტნიორული ხელშეკრულებებით.",
      "Мы работаем с ведущими девелоперскими компаниями Грузии по прямым партнёрским соглашениям.",
    ),
  },

  contact: {
    eyebrow: t(
      "Birbaşa əlaqə",
      "Doğrudan iletişim",
      "Direct contact",
      "პირდაპირი კონტაქტი",
      "Прямой контакт",
    ),
    title: t(
      "Büdcənizə uyğun əmlak seçimlərini WhatsApp-da əldə edin",
      "Bütçenize uygun gayrimenkul seçeneklerini WhatsApp’tan alın",
      "Get a selection of properties within your budget on WhatsApp",
      "მიიღეთ თქვენი ბიუჯეტის შესაბამისი უძრავი ქონების შერჩევა WhatsApp-ში",
      "Получите подборку объектов под ваш бюджет в WhatsApp",
    ),
    description: t(
      "Büdcənizi və məqsədinizi deyin (yaşamaq, yoxsa investisiya üçün), konkret obyektləri qiymətləri, planları və gəlirlilik hesabı ilə göndərək. Konsultasiya pulsuzdur.",
      "Bütçenizi ve amacınızı söyleyin (oturmak için mi yoksa yatırım için mi), somut birimleri fiyatları, planları ve getiri hesabıyla gönderelim. Danışmanlık ücretsizdir.",
      "Tell us your budget and your goal (to live in or to invest) and we will send concrete units with prices, floor plans and a return calculation. The consultation is free.",
      "გვითხარით ბიუჯეტი და მიზანი (საცხოვრებლად თუ ინვესტიციისთვის) და გამოგიგზავნით კონკრეტულ ბინებს ფასებით, გეგმებით და უკუგების გათვლით. კონსულტაცია უფასოა.",
      "Назовите бюджет и цель (для жизни или для инвестиций), и мы пришлём конкретные квартиры с ценами, планировками и расчётом доходности. Консультация бесплатна.",
    ),
    hours: t(
      "Bazar ertəsi – şənbə · 10:00 – 20:00",
      "Pazartesi – Cumartesi · 10:00 – 20:00",
      "Monday – Saturday · 10:00 – 20:00",
      "ორშაბათი – შაბათი · 10:00 – 20:00",
      "Понедельник – суббота · 10:00 – 20:00",
    ),
    /** Generic prefilled WhatsApp text used by header, footer and CTA. */
    enquiry: t(
      "Salam! Adress Realty-nin investisiya layihələri ilə maraqlanıram.",
      "Merhaba! Adress Realty yatırım projeleriyle ilgileniyorum.",
      "Hello! I am interested in Adress Realty's investment projects.",
      "გამარჯობა! დამაინტერესა Adress Realty-ის საინვესტიციო პროექტები.",
      "Здравствуйте! Интересуют инвестиционные проекты Adress Realty.",
    ),
    /** Reply opener from a broker. The lead's stored locale selects it. */
    whatsappReply: t(
      "Salam! Adress Realty-dən yazırıq. Sorğunuza görə təşəkkür edirik. Sizə necə kömək edə bilərik?",
      "Merhaba! Adress Realty'den yazıyoruz. Talebiniz için teşekkür ederiz. Size nasıl yardımcı olabiliriz?",
      "Hello! This is Adress Realty. Thank you for your enquiry. How can we help?",
      "გამარჯობა! Adress Realty-დან გწერთ. მადლობა თქვენი მოთხოვნისთვის. როგორ შეგვიძლია დაგეხმაროთ?",
      "Здравствуйте! Пишем из Adress Realty. Спасибо за ваш запрос. Чем можем помочь?",
    ),
    /** On the home page's plate, pointing at the contact route. */
    readMore: t(
      "Bütün əlaqə məlumatları",
      "Tüm iletişim bilgileri",
      "All contact details",
      "ყველა საკონტაქტო მონაცემი",
      "Все контакты",
    ),

    /* ---- the contact route's own copy ---- */

    pageTitle: t(
      "Bizimlə əlaqə",
      "Bizimle iletişim",
      "Get in touch",
      "დაგვიკავშირდით",
      "Свяжитесь с нами",
    ),
    pageDescription: t(
      "İki satış xətti, WhatsApp, e-poçt və geri zəng forması. Hansı yolu seçsəniz, bir iş günü ərzində cavab verəcəyik.",
      "İki satış hattı, WhatsApp, e-posta ve geri arama formu. Hangisini seçerseniz, bir iş günü içinde dönüş yapacağız.",
      "Two sales lines, WhatsApp, email and a call-back form. Whichever you pick, you will hear back within one working day.",
      "ორი გაყიდვების ხაზი, WhatsApp, ელფოსტა და დარეკვის ფორმა. რომელსაც აირჩევთ, ერთ სამუშაო დღეში გიპასუხებთ.",
      "Две линии продаж, WhatsApp, почта и форма обратного звонка. Что бы вы ни выбрали, ответим в течение рабочего дня.",
    ),
    linesHeading: t(
      "Telefon xətləri",
      "Telefon hatları",
      "Phone lines",
      "სატელეფონო ხაზები",
      "Телефонные линии",
    ),
    officeHeading: t("Ofis", "Ofis", "The office", "ოფისი", "Офис"),
    /**
     * Honest about what the map shows, in the same way the project page's
     * caption is: the agency has no published street address, so the embed is
     * a city and saying otherwise would send an investor to a door that is
     * not there.
     */
    officeNote: t(
      "Tbilisidə görüşlər əvvəlcədən razılaşdırılır - dəqiq ünvanı və vaxtı təsdiqləyəndə göndəririk.",
      "Tiflis'te görüşmeler önceden ayarlanır - tam adresi ve saati teyit ederken gönderiyoruz.",
      "Meetings in Tbilisi are arranged in advance; we send the exact address and the time when we confirm.",
      "თბილისში შეხვედრები წინასწარ ეწყობა - ზუსტ მისამართს და დროს დადასტურებისას გამოგიგზავნით.",
      "Встречи в Тбилиси назначаются заранее - точный адрес и время присылаем при подтверждении.",
    ),
  },

  footer: {
    about: t(
      "Gürcüstanda daşınmaz əmlak üzrə investisiya agentliyi. Tbilisi, Batumi və digər perspektivli bölgələrdə layihələr seçir və əmlak seçimindən mülkiyyət qeydiyyatına qədər alış prosesini müşayiət edirik.",
      "Gürcistan’da gayrimenkul yatırım danışmanlığı. Tiflis, Batum ve diğer potansiyel bölgelerde projeler seçiyor; gayrimenkul seçiminden mülkiyet kaydına kadar satın alma sürecini takip ediyoruz.",
      "Real estate investment agency in Georgia. We select projects in Tbilisi, Batumi and other promising locations and support your purchase from property selection to ownership registration.",
      "უძრავი ქონების საინვესტიციო სააგენტო საქართველოში. ვარჩევთ პროექტებს თბილისში, ბათუმსა და სხვა პერსპექტიულ ლოკაციებში და გახლავართ შეძენის პროცესში ობიექტის არჩევიდან საკუთრების რეგისტრაციამდე.",
      "Инвестиционное агентство недвижимости в Грузии. Подбираем проекты в Тбилиси, Батуми и других перспективных локациях и сопровождаем покупку от выбора объекта до регистрации собственности.",
    ),
    navHeading: t(
      "Naviqasiya",
      "Gezinme",
      "Navigation",
      "ნავიგაცია",
      "Навигация",
    ),
    contactHeading: t("Əlaqə", "İletişim", "Contact", "კონტაქტი", "Контакты"),
    location: t(
      "Tbilisi, Gürcüstan",
      "Tiflis, Gürcistan",
      "Tbilisi, Georgia",
      "თბილისი, საქართველო",
      "Тбилиси, Грузия",
    ),
    /** {year} is substituted at render time. */
    rights: t(
      "© {year} Adress Realty. Bütün hüquqlar qorunur.",
      "© {year} Adress Realty. Tüm hakları saklıdır.",
      "© {year} Adress Realty. All rights reserved.",
      "© {year} Adress Realty. ყველა უფლება დაცულია.",
      "© {year} Adress Realty. Все права защищены.",
    ),
  },
  /**
   * The chips on an apartment card.
   *
   * A closed, translated set rather than free text, and that is the one place
   * this work deliberately stops short of "the broker types it". A name is
   * written once per apartment and read as a name; a chip is read as a
   * property, appears across the whole portfolio, and would need five
   * translations each time somebody invented one. So the words are here and
   * the broker picks them, exactly as with the amenities above.
   *
   * Adding one is three lines: an entry here, a member on `PlanBadge`, a row
   * in `planBadgeLabels`. The compiler names the two it is missing.
   */
  planBadges: {
    seaView: t(
      "Dəniz mənzərəsi",
      "Deniz manzarası",
      "Sea view",
      "ზღვის ხედი",
      "Вид на море",
    ),
    cityView: t(
      "Şəhər mənzərəsi",
      "Şehir manzarası",
      "City view",
      "ქალაქის ხედი",
      "Вид на город",
    ),
    panoramic: t(
      "Panoram şüşələnmə",
      "Panoramik cephe",
      "Panoramic glazing",
      "პანორამული მინა",
      "Панорамное остекление",
    ),
    terrace: t("Terasa", "Teras", "Terrace", "ტერასა", "Терраса"),
    balcony: t("Balkon", "Balkon", "Balcony", "აივანი", "Балкон"),
    duplex: t("Dupleks", "Dubleks", "Duplex", "დუპლექსი", "Дуплекс"),
    privateGarden: t(
      "Şəxsi həyət",
      "Özel bahçe",
      "Private garden",
      "კერძო ეზო",
      "Собственный двор",
    ),
    highFloor: t(
      "Yuxarı mərtəbələr",
      "Üst katlar",
      "Upper floors",
      "ზედა სართულები",
      "Верхние этажи",
    ),
    corner: t(
      "Künc mənzil",
      "Köşe daire",
      "Corner apartment",
      "კუთხის ბინა",
      "Угловая квартира",
    ),
    furnished: t(
      "Mebel ilə",
      "Mobilyalı",
      "Furnished",
      "ავეჯით",
      "С мебелью",
    ),
    installment: t(
      "Hissə-hissə ödəniş",
      "Taksitli ödeme",
      "Payment by instalments",
      "განვადება",
      "Рассрочка",
    ),
    smartHome: t(
      "Smart Home",
      "Akıllı ev",
      "Smart home",
      "ჭკვიანი სახლი",
      "Умный дом",
    ),
  },

  amenities: {
    pool: t("Hovuz", "Havuz", "Swimming pool", "აუზი", "Бассейн"),
    parking: t(
      "Yeraltı parkinq",
      "Yeraltı otopark",
      "Underground parking",
      "მიწისქვეშა პარკინგი",
      "Подземный паркинг",
    ),
    spa: t("SPA mərkəzi", "SPA merkezi", "Spa", "სპა", "Спа"),
    fitness: t("Fitnes zalı", "Fitness salonu", "Fitness", "ფიტნესი", "Фитнес"),
    concierge: t("Konsyerj", "Konsiyerj", "Concierge", "კონსიერჟი", "Консьерж"),
    security: t(
      "24/7 mühafizə",
      "24/7 güvenlik",
      "24/7 security",
      "24/7 დაცვა",
      "Охрана 24/7",
    ),
    lobby: t(
      "Nümayəndəlik lobbi",
      "Prestijli lobi",
      "Signature lobby",
      "სარეპრეზენტაციო ლობი",
      "Представительское лобби",
    ),
    rooftop: t(
      "Damüstü terasa",
      "Çatı terası",
      "Rooftop terrace",
      "სახურავის ტერასა",
      "Терраса на крыше",
    ),
    garden: t(
      "Yaşıl həyət",
      "Yeşil avlu",
      "Landscaped garden",
      "გამწვანებული ეზო",
      "Озеленённый двор",
    ),
    commercial: t(
      "Ticarət sahələri",
      "Ticari alanlar",
      "Retail spaces",
      "კომერციული ფართები",
      "Коммерческие площади",
    ),
  },

  detail: {
    back: t(
      "Bütün layihələr",
      "Tüm projeler",
      "All projects",
      "ყველა პროექტი",
      "Все проекты",
    ),
    developer: t("Developer", "Geliştirici", "Developer", "დეველოპერი", "Застройщик"),
    handoverLabel: t("Təhvil", "Teslim", "Handover", "ჩაბარება", "Сдача"),
    floors: t("Mərtəbə", "Kat", "Floors", "სართული", "Этажей"),
    aboutHeading: t(
      "Layihə haqqında",
      "Proje hakkında",
      "About the project",
      "პროექტის შესახებ",
      "О проекте",
    ),
    galleryHeading: t("Qalereya", "Galeri", "Gallery", "გალერეა", "Галерея"),
    filmsHeading: t("Layihə filmləri", "Proje filmleri", "Project films", "პროექტის ფილმები", "Фильмы о проекте"),
    filmPlay: t("Filmi oynat", "Filmi oynat", "Play the film", "ფილმის ჩართვა", "Смотреть фильм"),
    /** The parking section (2026-10-01); see `Parking` in lib/data.ts. */
    parkingHeading: t("Parkinq", "Otopark", "Parking", "პარკინგი", "Паркинг"),
    /** The project's total, not what is left - see `Parking`. */
    parkingSpaces: t("Layihədə yerlər", "Projedeki yer sayısı", "Spaces in the project", "ადგილები პროექტში", "Мест в проекте"),
    parkingArea: t("Bir yerin sahəsi", "Bir yerin alanı", "Area per space", "ერთი ადგილის ფართი", "Площадь места"),
    parkingPrice: t("Bir yerin qiyməti", "Yer başına fiyat", "Price per space", "ერთი ადგილის ფასი", "Цена за место"),
    parkingAsk: t("Parkinq haqqında soruşun", "Otoparkı sorun", "Ask about parking", "იკითხეთ პარკინგის შესახებ", "Спросить о паркинге"),
    parkingEnquiry: t(
      "Salam! {project} layihəsində parkinq yeri ilə maraqlanıram. Boş yerlər və şərtlər haqqında yaza bilərsinizmi?",
      "Merhaba! {project} projesinde bir otopark yeriyle ilgileniyorum. Boş yerleri ve koşulları yazabilir misiniz?",
      "Hello! I am interested in a parking space at {project}. Could you tell me which spaces are free and the terms?",
      "გამარჯობა! {project}-ში პარკინგის ადგილი მაინტერესებს. შეგიძლიათ მომწეროთ, რომელი ადგილებია თავისუფალი და რა პირობებით?",
      "Здравствуйте! Интересует парковочное место в {project}. Подскажите, какие места свободны и на каких условиях?",
    ),
    galleryHint: t(
      "Böyütmək üçün şəklə toxunun",
      "Büyütmek için görsele dokunun",
      "Tap an image to enlarge",
      "დააჭირეთ სურათს გასადიდებლად",
      "Нажмите на фото, чтобы увеличить",
    ),
    close: t("Bağla", "Kapat", "Close", "დახურვა", "Закрыть"),
    prev: t("Əvvəlki", "Önceki", "Previous", "წინა", "Предыдущее"),
    next: t("Sonrakı", "Sonraki", "Next", "შემდეგი", "Следующее"),
    amenitiesHeading: t(
      "İnfrastruktur",
      "Altyapı",
      "Infrastructure",
      "ინფრასტრუქტურა",
      "Инфраструктура",
    ),
    mapHeading: t(
      "Yerləşmə",
      "Konum",
      "Location",
      "მდებარეობა",
      "Расположение",
    ),
    mapOpen: t(
      "Google Xəritələrdə aç",
      "Google Haritalar'da aç",
      "Open in Google Maps",
      "გახსნა Google Maps-ში",
      "Открыть в Google Картах",
    ),
    /** Shown only while a project has no pinned coordinates. */
    mapApproximate: t(
      "Xəritədə rayon göstərilib, binanın dəqiq girişi yox. Dəqiq ünvanı və ətrafdakı infrastrukturu sorğu ilə göndəririk.",
      "Haritada bölge gösteriliyor, binanın tam girişi değil. Kesin adresi ve çevredeki altyapıyı talep üzerine gönderiyoruz.",
      "The map shows the district, not the building's exact entrance. We send the precise address and what surrounds it on request.",
      "რუკაზე უბანია ნაჩვენები და არა შენობის ზუსტი შესასვლელი. ზუსტ მისამართს და გარშემო ინფრასტრუქტურას მოთხოვნისამებრ გიგზავნით.",
      "На карте показан район, а не точный вход в здание. Точный адрес и окружение отправляем по запросу.",
    ),
    /**
     * The settlement badge, beside the starting price.
     *
     * The label is translated and the tickers are not: USDT and BTC read the
     * same in every market, and an investor scanning the page for them is
     * looking for the letters rather than for a sentence.
     */
    crypto: t(
      "Kriptovalyuta ilə ödəniş",
      "Kripto ile ödeme",
      "Crypto Friendly",
      "ანგარიშსწორება კრიპტოთი",
      "Оплата криптовалютой",
    ),
    cryptoTickers: t(
      "USDT / BTC",
      "USDT / BTC",
      "USDT / BTC",
      "USDT / BTC",
      "USDT / BTC",
    ),
    plansHeading: t(
      "Mənzil tipologiyası və planlar",
      "Daire tipolojisi ve planlar",
      "Layouts and floor plans",
      "ბინების ტიპოლოგია და გეგმარებები",
      "Типология квартир и планировки",
    ),
    plansNote: t(
      "Sahə və qiymət mərtəbəyə və mənzilə görə dəyişir. Dəqiq ölçüləri olan rəsmi cizgiləri və mərtəbə planını sorğu ilə göndəririk.",
      "Alan ve fiyat kata ve daireye göre değişir. Kesin ölçüleri içeren resmî çizimleri ve kat planını talep üzerine gönderiyoruz.",
      "Area and price vary by floor and by apartment. Official drawings with exact dimensions and the floor layout are sent on request.",
      "ფართობი და ფასი იცვლება სართულისა და ბინის მიხედვით. ზუსტი ზომების მქონე ოფიციალურ ნახაზს და სართულის გეგმას მოთხოვნისამებრ გიგზავნით.",
      "Площадь и цена зависят от этажа и квартиры. Официальные чертежи с точными размерами и план этажа отправляем по запросу.",
    ),
    /** Under a plan drawing that can be opened full screen. */
    planZoom: t(
      "Cizgiyə toxunun - tam ekranda açılır",
      "Çizime dokunun - tam ekranda açılır",
      "Tap the drawing to open it full screen",
      "შეეხეთ ნახაზს - გაიხსნება სრულ ეკრანზე",
      "Нажмите на чертёж, чтобы открыть во весь экран",
    ),
    planEnlarge: t("Böyüt", "Büyüt", "Zoom in", "გადიდება", "Увеличить"),
    planFit: t("Tam plan", "Tüm plan", "Fit drawing", "სრული ნახაზი", "Весь чертёж"),
    /** Over an opened drawing, until it is zoomed: the gesture is not obvious on a desktop. */
    planPinch: t(
      "Böyütmək üçün toxunun və ya iki barmaqla açın",
      "Büyütmek için dokunun veya iki parmakla açın",
      "Tap or pinch to zoom",
      "გასადიდებლად შეეხეთ ან თითებით გაშალეთ",
      "Нажмите или разведите пальцы, чтобы увеличить",
    ),
    /** Stands in for the drawing on an apartment that has none yet. */
    planNoImage: t(
      "Bu mənzil üçün cizgini sorğu ilə göndəririk",
      "Bu daire için çizimi talep üzerine gönderiyoruz",
      "The drawing for this apartment is sent on request",
      "ამ ბინის ნახაზს მოთხოვნისამებრ გიგზავნით",
      "Чертёж этой квартиры отправляем по запросу",
    ),
    planArea: t("Sahə", "Alan", "Area", "ფართობი", "Площадь"),
    ctaButton: t(
      "WhatsApp-da soruş",
      "WhatsApp'tan sor",
      "Ask on WhatsApp",
      "კითხვა WhatsApp-ზე",
      "Спросить в WhatsApp",
    ),
    /**
     * {project}, {location}, {unit}, {area} are substituted.
     *
     * `{unit}` used to be one of five generic typology words, so the sentence
     * could say "the {unit} type". It is now whatever the broker named the
     * apartment - "Studio with a sea panorama", "Villa type B" - so the name
     * is quoted and the sentence no longer calls it a type.
     */
    unitEnquiry: t(
      "Salam! {project} ({location}) layihəsində «{unit}», təxminən {area} m² maraqlandırır. Planı, mövcud mənzilləri və ödəniş şərtlərini göndərə bilərsinizmi?",
      "Merhaba! {project} ({location}) projesinde «{unit}», yaklaşık {area} m² ilgimi çekiyor. Planı, boş daireleri ve ödeme koşullarını gönderebilir misiniz?",
      "Hello! I am interested in «{unit}», about {area} m², at {project} ({location}). Could you send the plan, available apartments and payment terms?",
      "გამარჯობა! დამაინტერესა «{unit}», დაახლოებით {area} მ², პროექტში {project} ({location}). შეგიძლიათ გამომიგზავნოთ გეგმა, თავისუფალი ბინები და გადახდის პირობები?",
      "Здравствуйте! Интересует «{unit}», около {area} м², в проекте {project} ({location}). Можете прислать план, свободные квартиры и условия оплаты?",
    ),
    /** The stamp on an apartment the broker has marked sold. */
    planSold: t("Satılıb", "Satıldı", "Sold", "გაყიდულია", "Продано"),
    /**
     * The button on a sold apartment's card.
     *
     * Not the same "ask on WhatsApp" as a card for sale: asking about an
     * apartment that is gone is a question with one answer, and the visitor
     * who liked it is really asking what else there is like it.
     */
    soldCta: t(
      "Oxşar mənzil soruş",
      "Benzer daire sor",
      "Ask about a similar one",
      "მსგავსი ბინის მოთხოვნა",
      "Спросить о похожей квартире",
    ),
    /**
     * The message behind `soldCta`. Same placeholders as `unitEnquiry`.
     *
     * The Russian says "no longer on sale" rather than "sold", because the
     * participle would have to agree with a name the broker wrote and the
     * sentence cannot know its gender.
     */
    soldEnquiry: t(
      "Salam! {project} ({location}) layihəsində «{unit}», təxminən {area} m², artıq satılıb. Oxşar mənzil təklif edə bilərsinizmi?",
      "Merhaba! {project} ({location}) projesindeki «{unit}», yaklaşık {area} m², satılmış. Benzer bir daire önerebilir misiniz?",
      "Hello! I see «{unit}», about {area} m², at {project} ({location}) is sold. Could you suggest a similar apartment?",
      "გამარჯობა! «{unit}», დაახლოებით {area} მ², პროექტში {project} ({location}) უკვე გაყიდულია. შეგიძლიათ მსგავსი ბინა შემომთავაზოთ?",
      "Здравствуйте! «{unit}», около {area} м², в проекте {project} ({location}) уже нет в продаже. Можете предложить похожую квартиру?",
    ),
    /** A board group can be reserved or not yet released, without any sale. */
    unavailableEnquiry: t(
      "Salam! {project} ({location}) layihəsində «{unit}», təxminən {area} m², hazırda mövcud deyil. Oxşar mənzil təklif edə bilərsinizmi?",
      "Merhaba! {project} ({location}) projesindeki «{unit}», yaklaşık {area} m², şu anda müsait değil. Benzer bir daire önerebilir misiniz?",
      "Hello! «{unit}», about {area} m², at {project} ({location}) is currently unavailable. Could you suggest a similar apartment?",
      "გამარჯობა! «{unit}», დაახლოებით {area} მ², პროექტში {project} ({location}) ამჟამად თავისუფალი არ არის. შეგიძლიათ მსგავსი ბინა შემომთავაზოთ?",
      "Здравствуйте! «{unit}», около {area} м², в проекте {project} ({location}) сейчас недоступна. Можете предложить похожую квартиру?",
    ),
  },

  /**
   * The availability board on a project page (2026-09-27) - see
   * lib/availability.ts. {n}, {total}, {date}, {project}, {floor} are
   * substituted where they appear.
   */
  availability: {
    heading: t(
      "Mənzillərin vəziyyəti",
      "Daire durumu",
      "Apartment availability",
      "ბინების ხელმისაწვდომობა",
      "Наличие квартир",
    ),
    summary: t(
      "{total} mənzildən {n} boşdur",
      "{total} daireden {n} müsait",
      "{n} of {total} apartments available",
      "{total} ბინიდან თავისუფალია {n}",
      "Свободно {n} из {total} квартир",
    ),
    updated: t("Yenilənib: {date}", "Güncellendi: {date}", "Updated {date}", "განახლდა: {date}", "Обновлено: {date}"),
    status: {
      available: t("Boş", "Müsait", "Available", "თავისუფალი", "Свободна"),
      reserved: t("Rezerv edilib", "Rezerve", "Reserved", "დაჯავშნილი", "Забронирована"),
      sold: t("Satılıb", "Satıldı", "Sold", "გაყიდული", "Продана"),
      unavailable: t("Mövcud deyil", "Müsait değil", "Not available", "მიუწვდომელი", "Недоступна"),
    },
    views: {
      sea: t("Dəniz", "Deniz", "Sea", "ზღვა", "Море"),
      mountain: t("Dağlar", "Dağlar", "Mountains", "მთა", "Горы"),
      city: t("Şəhər", "Şehir", "City", "ქალაქი", "Город"),
      park: t("Park", "Park", "Park", "პარკი", "Парк"),
      lake: t("Göl", "Göl", "Lake", "ტბა", "Озеро"),
      yard: t("Həyət", "Avlu", "Courtyard", "ეზო", "Двор"),
    },
    floor: t("Mərtəbə", "Kat", "Floor", "სართული", "Этаж"),
    block: t("Blok", "Blok", "Block", "ბლოკი", "Блок"),
    allLayouts: t("Bütün planlar", "Tüm planlar", "All layouts", "ყველა გეგმარება", "Все планировки"),
    anyView: t("İstənilən mənzərə", "Tüm manzaralar", "Any view", "ნებისმიერი ხედი", "Любой вид"),
    onlyAvailable: t("Yalnız boş", "Sadece müsait", "Only available", "მხოლოდ თავისუფალი", "Только свободные"),
    hint: t(
      "Təfərrüatlar üçün mənzilə toxunun.",
      "Ayrıntılar için bir daireye dokunun.",
      "Tap an apartment to see its details.",
      "დააჭირეთ ბინას დეტალების სანახავად.",
      "Нажмите на квартиру, чтобы увидеть детали.",
    ),
    apartment: t("Mənzil {n}", "Daire {n}", "Apartment {n}", "ბინა {n}", "Квартира {n}"),
    layout: t("Plan", "Plan", "Layout", "გეგმარება", "Планировка"),
    view: t("Mənzərə", "Manzara", "View", "ხედი", "Вид"),
    price: t("Qiymət", "Fiyat", "Price", "ფასი", "Цена"),
    onRequest: t("Sorğu ilə", "Talep üzerine", "On request", "მოთხოვნით", "По запросу"),
    /** Under a type's picture shown for an apartment with no drawing of its own. */
    exampleLayout: t(
      "Bu tip üçün nümunə plan",
      "Bu tip için örnek plan",
      "Example layout for this type",
      "ამ ტიპის სანიმუშო გეგმა",
      "Пример планировки этого типа",
    ),
    /** Under a general render matched by area, not drawn for this apartment. */
    similarLayout: t(
      "Oxşar sahəli mənzil nümunəsi",
      "Benzer büyüklükte bir daire örneği",
      "Example of a similar-sized apartment",
      "მსგავსი ფართის ბინის მაგალითი",
      "Пример квартиры похожей площади",
    ),
    none: t(
      "Filtrə uyğun mənzil yoxdur.",
      "Filtreye uyan daire yok.",
      "No apartment matches the filter.",
      "ფილტრს არც ერთი ბინა არ შეესაბამება.",
      "Нет квартир, подходящих под фильтр.",
    ),
    ask: t(
      "Bu mənzil barədə soruş",
      "Bu daireyi sor",
      "Ask about this apartment",
      "იკითხეთ ამ ბინის შესახებ",
      "Спросить об этой квартире",
    ),
    /** The WhatsApp message behind `ask`, for an apartment still for sale. */
    enquiry: t(
      "Salam! {project} layihəsində {n} nömrəli mənzil maraqlandırır (mərtəbə {floor}). Hələ satışdadırmı və şərtləri göndərə bilərsinizmi?",
      "Merhaba! {project} projesindeki {n} numaralı daireyle ilgileniyorum (kat {floor}). Hâlâ satışta mı, koşulları gönderebilir misiniz?",
      "Hello! I am interested in apartment {n} at {project} (floor {floor}). Is it still available, and could you send the terms?",
      "გამარჯობა! მაინტერესებს ბინა {n} პროექტში {project} (სართული {floor}). ისევ თავისუფალია? შეგიძლიათ პირობები გამომიგზავნოთ?",
      "Здравствуйте! Интересует квартира {n} в проекте {project} (этаж {floor}). Она ещё свободна? Можете прислать условия?",
    ),
    /** For an apartment reserved or sold: the visitor wants one like it. */
    similarEnquiry: t(
      "Salam! {project} layihəsində {n} nömrəli mənzil artıq boş deyil (mərtəbə {floor}). Oxşar mənzil təklif edə bilərsinizmi?",
      "Merhaba! {project} projesindeki {n} numaralı daire artık müsait değil (kat {floor}). Benzer bir daire önerebilir misiniz?",
      "Hello! Apartment {n} at {project} (floor {floor}) is no longer available. Could you suggest a similar one?",
      "გამარჯობა! ბინა {n} პროექტში {project} (სართული {floor}) უკვე აღარ არის თავისუფალი. შეგიძლიათ მსგავსი შემომთავაზოთ?",
      "Здравствуйте! Квартира {n} в проекте {project} (этаж {floor}) уже недоступна. Можете предложить похожую?",
    ),
    /** Unreleased stock was never offered, so do not say "no longer". */
    unavailableEnquiry: t(
      "Salam! {project} layihəsində {n} nömrəli mənzil hazırda mövcud deyil (mərtəbə {floor}). Oxşar mənzil təklif edə bilərsinizmi?",
      "Merhaba! {project} projesindeki {n} numaralı daire şu anda müsait değil (kat {floor}). Benzer bir daire önerebilir misiniz?",
      "Hello! Apartment {n} at {project} (floor {floor}) is not available. Could you suggest a similar one?",
      "გამარჯობა! ბინა {n} პროექტში {project} (სართული {floor}) მიუწვდომელია. შეგიძლიათ მსგავსი შემომთავაზოთ?",
      "Здравствуйте! Квартира {n} в проекте {project} (этаж {floor}) сейчас недоступна. Можете предложить похожую?",
    ),
  },

  /**
   * The personal selection page, `/[locale]/s/{id}`.
   *
   * Every sentence that carries the client's name puts it in the address
   * position - "Nino, we selected..." - and never inside the grammar. Georgian
   * and Russian would otherwise have to decline a name the broker typed
   * ("ნინოსთვის", "для Ивана"), which no template can do for every name.
   * One and several apartments are separate strings for the same reason:
   * the noun and the demonstrative both change, in every language.
   */
  selection: {
    eyebrow: t(
      "Şəxsi seçim",
      "Size özel seçki",
      "Personal selection",
      "პირადი შერჩევა",
      "Персональная подборка",
    ),
    /**
     * {name} is the client, as the broker wrote it.
     *
     * "Premium" is the agency's own word for itself - see AGENTS.md, which
     * also rules out the one it replaced. The unnamed forms double as the
     * page title and the share card's headline, so they must read as a
     * heading with no name in front of them.
     */
    headingManyNamed: t(
      "{name}, sizin üçün seçilmiş premium mənzillər",
      "{name}, sizin için seçilmiş premium daireler",
      "{name}, premium apartments selected for you",
      "{name}, თქვენთვის შერჩეული პრემიუმ ბინები",
      "{name}, премиальные квартиры, подобранные для вас",
    ),
    headingMany: t(
      "Sizin üçün seçilmiş premium mənzillər",
      "Sizin için seçilmiş premium daireler",
      "Premium apartments selected for you",
      "თქვენთვის შერჩეული პრემიუმ ბინები",
      "Премиальные квартиры, подобранные для вас",
    ),
    headingOneNamed: t(
      "{name}, sizin üçün seçilmiş premium mənzil",
      "{name}, sizin için seçilmiş premium daire",
      "{name}, a premium apartment selected for you",
      "{name}, თქვენთვის შერჩეული პრემიუმ ბინა",
      "{name}, премиальная квартира, подобранная для вас",
    ),
    headingOne: t(
      "Sizin üçün seçilmiş premium mənzil",
      "Sizin için seçilmiş premium daire",
      "A premium apartment selected for you",
      "თქვენთვის შერჩეული პრემიუმ ბინა",
      "Премиальная квартира, подобранная для вас",
    ),
    /** {date} is already formatted in the page's language. */
    prepared: t(
      "Hazırlanıb: {date}",
      "Hazırlandı: {date}",
      "Prepared {date}",
      "მომზადდა: {date}",
      "Подготовлено: {date}",
    ),
    /**
     * Beside `prepared` once the broker has edited the selection. The client
     * may have read the earlier version, and a page that changed without
     * saying so reads as a page that cannot be trusted.
     */
    updated: t(
      "yenilənib: {date}",
      "güncellendi: {date}",
      "updated {date}",
      "განახლდა: {date}",
      "обновлено: {date}",
    ),
    /**
     * Price over area for this one apartment - not the building's rate the
     * project page prints, which is why the label names the apartment.
     */
    perSqm: t(
      "Bu mənzilin $/m²",
      "Bu dairenin $/m²",
      "This apartment's $/m²",
      "ამ ბინის $/მ²",
      "$/м² этой квартиры",
    ),
    ourNote: t("Qeydimiz", "Notumuz", "Our note", "ჩვენი კომენტარი", "Наш комментарий"),
    interested: t(
      "Bu mənzil məni maraqlandırır",
      "Bu daire ilgimi çekiyor",
      "I'm interested in this one",
      "ეს ბინა მაინტერესებს",
      "Меня интересует эта квартира",
    ),
    /** {link} is this page, so the office knows which selection is meant. */
    interestEnquiry: t(
      "Salam! Göndərdiyiniz seçimdə ({link}) {project} layihəsindəki «{unit}» məni maraqlandırır.",
      "Merhaba! Gönderdiğiniz seçkide ({link}) {project} projesindeki «{unit}» ilgimi çekiyor.",
      "Hello! In the selection you sent me ({link}), I'm interested in «{unit}» at {project}.",
      "გამარჯობა! თქვენ მიერ გამოგზავნილ შერჩევაში ({link}) მაინტერესებს «{unit}», პროექტი {project}.",
      "Здравствуйте! В подборке, которую вы прислали ({link}), меня интересует «{unit}» в проекте {project}.",
    ),
    /** Behind the button on a sold or withdrawn apartment. */
    similarEnquiry: t(
      "Salam! Göndərdiyiniz seçimdə ({link}) {project} layihəsindəki «{unit}» artıq mövcud deyil. Oxşar mənzil təklif edə bilərsinizmi?",
      "Merhaba! Gönderdiğiniz seçkide ({link}) {project} projesindeki «{unit}» artık mevcut değil. Benzer bir daire önerebilir misiniz?",
      "Hello! In the selection you sent me ({link}), «{unit}» at {project} is no longer available. Could you suggest something similar?",
      "გამარჯობა! თქვენ მიერ გამოგზავნილ შერჩევაში ({link}) «{unit}», პროექტი {project}, ხელმისაწვდომი აღარ არის. შეგიძლიათ მსგავსი ბინა შემომთავაზოთ?",
      "Здравствуйте! В подборке, которую вы прислали ({link}), «{unit}» в проекте {project} больше нет в продаже. Можете предложить что-то похожее?",
    ),
    viewProject: t(
      "Layihəyə bax",
      "Projeyi gör",
      "View the project",
      "პროექტის ნახვა",
      "Смотреть проект",
    ),
    viewPlan: t(
      "Plana bax",
      "Planı gör",
      "View the plan",
      "გეგმის ნახვა",
      "Смотреть планировку",
    ),
    /**
     * An apartment deleted, or a project pulled back, since the link was
     * sent. "Not on sale" in Russian avoids agreeing with a gendered noun.
     */
    gone: t(
      "Artıq mövcud deyil",
      "Artık mevcut değil",
      "No longer available",
      "ხელმისაწვდომი აღარ არის",
      "Нет в продаже",
    ),
    /** Over the one-row-per-apartment summary that opens the list. */
    glanceHeading: t("Qısaca", "Özetle", "At a glance", "მოკლედ", "Коротко"),
    /**
     * "{n} apartments", under the greeting. Two forms are enough because a
     * selection holds one to four: Russian 2-4 all take "квартиры", and
     * Georgian, Azerbaijani and Turkish keep the noun singular after a number.
     */
    countOne: t("1 mənzil", "1 daire", "1 apartment", "1 ბინა", "1 квартира"),
    countMany: t(
      "{n} mənzil",
      "{n} daire",
      "{n} apartments",
      "{n} ბინა",
      "{n} квартиры",
    ),
    contactTitle: t(
      "Seçimlə bağlı sualınız var?",
      "Seçkiyle ilgili sorunuz mu var?",
      "Questions about this selection?",
      "შერჩევასთან დაკავშირებით კითხვები გაქვთ?",
      "Есть вопросы по подборке?",
    ),
    contactText: t(
      "WhatsApp-da yazın və ya ofisə zəng edin.",
      "WhatsApp'tan yazın ya da ofisi arayın.",
      "Write to us on WhatsApp or call the office.",
      "მოგვწერეთ WhatsApp-ზე ან დარეკეთ ოფისში.",
      "Напишите нам в WhatsApp или позвоните в офис.",
    ),
    contactEnquiry: t(
      "Salam! Göndərdiyiniz seçimlə bağlı sualım var ({link}).",
      "Merhaba! Gönderdiğiniz seçkiyle ilgili bir sorum var ({link}).",
      "Hello! I have a question about the selection you sent me ({link}).",
      "გამარჯობა! კითხვა მაქვს თქვენ მიერ გამოგზავნილ შერჩევასთან დაკავშირებით ({link}).",
      "Здравствуйте! У меня вопрос по подборке, которую вы прислали ({link}).",
    ),
    /**
     * Under the apartments. The prices are read live from the price list,
     * so the page says so rather than letting a changed figure look like a
     * mistake.
     */
    disclaimer: t(
      "Qiymətlər aktualdır və developerin qiymət siyahısı ilə birlikdə dəyişir. Sahə və qiymət mərtəbəyə görə fərqlənə bilər.",
      "Fiyatlar günceldir ve geliştiricinin fiyat listesiyle birlikte değişir. Alan ve fiyat kata göre farklılık gösterebilir.",
      "Prices are current and follow the developer's price list. Area and price can differ by floor.",
      "ფასები მიმდინარეა და დეველოპერის ფასების სიას მიჰყვება. ფართობი და ფასი შეიძლება სართულის მიხედვით განსხვავდებოდეს.",
      "Цены актуальны и меняются вместе с прайсом застройщика. Площадь и цена могут отличаться в зависимости от этажа.",
    ),
    revokedTitle: t(
      "Bu seçim artıq aktiv deyil",
      "Bu seçki artık geçerli değil",
      "This selection is no longer active",
      "ეს შერჩევა აღარ არის აქტიური",
      "Эта подборка больше не активна",
    ),
    revokedText: t(
      "Bizə yazın, sizin üçün yenilənmiş seçim hazırlayaq.",
      "Bize yazın, sizin için güncel bir seçki hazırlayalım.",
      "Write to us and we will prepare an up-to-date one for you.",
      "მოგვწერეთ და განახლებულ შერჩევას მოგიმზადებთ.",
      "Напишите нам, и мы подготовим для вас актуальную подборку.",
    ),
    revokedEnquiry: t(
      "Salam! Göndərdiyiniz seçim artıq aktiv deyil ({link}). Yenilənmiş seçim hazırlaya bilərsinizmi?",
      "Merhaba! Gönderdiğiniz seçki artık geçerli değil ({link}). Güncel bir seçki hazırlayabilir misiniz?",
      "Hello! The selection you sent me is no longer active ({link}). Could you prepare an up-to-date one?",
      "გამარჯობა! თქვენ მიერ გამოგზავნილი შერჩევა აღარ არის აქტიური ({link}). შეგიძლიათ განახლებული მომიმზადოთ?",
      "Здравствуйте! Подборка, которую вы прислали, больше не активна ({link}). Можете подготовить актуальную?",
    ),
  },

  imageKinds: {
    exterior: t("Eksteryer", "Dış cephe", "Exterior", "ექსტერიერი", "Экстерьер"),
    interior: t("İnteryer", "İç mekan", "Interior", "ინტერიერი", "Интерьер"),
    bedroom: t("Yataq otağı", "Yatak odası", "Bedroom", "საძინებელი", "Спальня"),
    bathroom: t("Sanitar qovşaq", "Banyo", "Bathroom", "სველი წერტილი", "Санузел"),
    fitness: t("Fitnes zalı", "Fitness salonu", "Fitness", "ფიტნესი", "Фитнес"),
    pool: t("Hovuz", "Havuz", "Pool", "აუზი", "Бассейн"),
    terrace: t("Terasa", "Teras", "Terrace", "ტერასა", "Терраса"),
  },

  /**
   * The 404 page.
   *
   * Written as a rescue rather than an apology. Almost every visitor who
   * lands here arrived from a link a broker sent — a project since taken
   * down, or a slug that changed — which means they were already interested
   * enough to click. The page's job is to get them to the portfolio or to
   * WhatsApp, so the copy names the likely cause and offers both.
   */
  notFound: {
    eyebrow: t(
      "Səhifə tapılmadı",
      "Sayfa bulunamadı",
      "Page not found",
      "გვერდი ვერ მოიძებნა",
      "Страница не найдена",
    ),
    title: t(
      "Bu link artıq işləmir",
      "Bu bağlantı artık çalışmıyor",
      "This link no longer works",
      "ეს ბმული აღარ მუშაობს",
      "Эта ссылка больше не работает",
    ),
    description: t(
      "Layihə portfeldən çıxarılmış ola bilər, ya da ünvan dəyişib. Portfelə baxın - və ya bizə yazın, axtardığınız layihəni tapaq.",
      "Proje portföyden çıkarılmış ya da adres değişmiş olabilir. Portföye göz atın - veya bize yazın, aradığınız projeyi bulalım.",
      "The project may have been withdrawn from the portfolio, or the address may have changed. Browse the portfolio - or write to us and we will find the project you were looking for.",
      "პროექტი შესაძლოა პორტფელიდან მოიხსნა, ან მისამართი შეიცვალა. დაათვალიერეთ პორტფელი - ან მოგვწერეთ და ვიპოვით პროექტს, რომელსაც ეძებდით.",
      "Возможно, проект убран из портфеля или адрес изменился. Посмотрите портфель - или напишите нам, и мы найдём проект, который вы искали.",
    ),
    cta: t(
      "Portfelə qayıt",
      "Portföye dön",
      "Back to the portfolio",
      "პორტფელში დაბრუნება",
      "Вернуться к портфелю",
    ),
    /** Prefilled WhatsApp text. {path} is the address that failed. */
    enquiry: t(
      "Salam! Sizin saytınızda bu linki açdım, amma işləmədi: {path}. Bu layihə ilə maraqlanıram.",
      "Merhaba! Sitenizde bu bağlantıyı açtım ama çalışmadı: {path}. Bu projeyle ilgileniyorum.",
      "Hello! I opened this link on your site and it did not work: {path}. I am interested in this project.",
      "გამარჯობა! თქვენს საიტზე გავხსენი ეს ბმული და არ იმუშავა: {path}. დამაინტერესა ეს პროექტი.",
      "Здравствуйте! Открыл на вашем сайте эту ссылку, и она не сработала: {path}. Интересует этот проект.",
    ),
  },

  /**
   * The error boundary.
   *
   * Says less than the 404 on purpose: a 404 has a known cause worth naming,
   * while this is an unexpected failure and guessing at it in five languages
   * would be five guesses. What it does offer is the retry, because the usual
   * cause is a read that timed out once.
   */
  error: {
    title: t(
      "Nəsə səhv getdi",
      "Bir şeyler ters gitti",
      "Something went wrong",
      "რაღაც შეცდომა მოხდა",
      "Что-то пошло не так",
    ),
    description: t(
      "Səhifə yüklənə bilmədi. Yenidən cəhd edin - problem davam edərsə, birbaşa bizə yazın.",
      "Sayfa yüklenemedi. Tekrar deneyin - sorun sürerse doğrudan bize yazın.",
      "The page could not be loaded. Try again - if it keeps happening, write to us directly.",
      "გვერდი ვერ ჩაიტვირთა. სცადეთ ხელახლა - თუ პრობლემა გრძელდება, პირდაპირ მოგვწერეთ.",
      "Страница не загрузилась. Попробуйте ещё раз - если проблема повторяется, напишите нам напрямую.",
    ),
    retry: t(
      "Yenidən cəhd et",
      "Tekrar dene",
      "Try again",
      "ხელახლა ცდა",
      "Попробовать снова",
    ),
  },

  /**
   * The call-back form.
   *
   * It exists because WhatsApp is not universal. A buyer at a desk, on a work
   * laptop, or simply unwilling to hand over a WhatsApp identity to a company
   * they have not met yet has, until now, had no way to start a conversation
   * on this site. The form asks for the two things a broker cannot call
   * without and nothing else — a third required field is a third chance to
   * abandon.
   */
  form: {
    eyebrow: t(
      "Geri zəng",
      "Geri arama",
      "Request a call",
      "დაგვიკავშირდით",
      "Обратный звонок",
    ),
    title: t(
      "Sizə özümüz zəng edək",
      "Sizi biz arayalım",
      "Let us call you",
      "ჩვენ დაგირეკავთ",
      "Мы перезвоним вам",
    ),
    /*
     * No longer "the route if you would rather not use WhatsApp": the visitor
     * now picks the channel, WhatsApp among them, so the copy says that and
     * stops arguing against one of its own options.
     */
    description: t(
      "Nömrənizi qoyun və sizinlə necə əlaqə saxlayaq, seçin. Bir iş günü ərzində cavab veririk.",
      "Numaranızı bırakın ve size nasıl ulaşalım, seçin. Bir iş günü içinde dönüyoruz.",
      "Leave your number and choose how we should reach you. We reply within one working day.",
      "დატოვეთ ნომერი და აირჩიეთ, როგორ დაგიკავშირდეთ. ერთ სამუშაო დღეში გიპასუხებთ.",
      "Оставьте номер и выберите, как с вами связаться. Ответим в течение рабочего дня.",
    ),
    name: t("Adınız", "Adınız", "Your name", "სახელი", "Ваше имя"),
    phone: t("Telefon", "Telefon", "Phone", "ტელეფონი", "Телефон"),
    /*
     * The three optional questions - `components/site/lead-qualifiers.tsx`.
     * Kept to a word or two each: they are tapped, not read, and on a phone
     * five budget bands already take two rows.
     */
    preferredChannel: t(
      "Sizinlə necə əlaqə saxlayaq?",
      "Size nasıl ulaşalım?",
      "How should we reach you?",
      "როგორ დაგიკავშირდეთ?",
      "Как с вами связаться?",
    ),
    /** The one channel that has a word; the other three are brand names. */
    channelCall: t("Zəng", "Arama", "Call", "ზარი", "Звонок"),
    purpose: t("Məqsəd", "Amaç", "Purpose", "მიზანი", "Цель"),
    purposeResidence: t(
      "Yaşamaq üçün",
      "Oturmak için",
      "To live in",
      "საცხოვრებლად",
      "Для жизни",
    ),
    purposeInvestment: t(
      "İnvestisiya üçün",
      "Yatırım için",
      "As an investment",
      "ინვესტიციისთვის",
      "Для инвестиций",
    ),
    budget: t("Büdcə", "Bütçe", "Budget", "ბიუჯეტი", "Бюджет"),
    /*
     * Only the first band has words in it. The rest are figures, identical in
     * every language, and repeated five times so every band resolves the same
     * way instead of two of them being special.
     */
    budgetUnder100k: t(
      "$100K-dək",
      "$100K'ya kadar",
      "Under $100K",
      "$100K-მდე",
      "до $100K",
    ),
    budget100kTo250k: t(
      "$100K-250K",
      "$100K-250K",
      "$100K-250K",
      "$100K-250K",
      "$100K-250K",
    ),
    budget250kTo1m: t(
      "$250K-1M",
      "$250K-1M",
      "$250K-1M",
      "$250K-1M",
      "$250K-1M",
    ),
    budget1mTo5m: t("$1M-5M", "$1M-5M", "$1M-5M", "$1M-5M", "$1M-5M"),
    budgetOver5m: t("$5M+", "$5M+", "$5M+", "$5M+", "$5M+"),
    /**
     * Optional, and labelled as optional.
     *
     * The phone is what this audience answers on; an address is a bonus the
     * office can write to later. Marking it required would cost enquiries to
     * collect something that may never be used, so the label says so out loud
     * rather than letting a visitor wonder whether the form will reject them.
     */
    email: t(
      "E-mail (istəyə bağlı)",
      "E-posta (isteğe bağlı)",
      "Email (optional)",
      "ელ. ფოსტა (არასავალდებულო)",
      "E-mail (необязательно)",
    ),
    /**
     * The consent tick. Unticked by default, in every language.
     *
     * Pre-ticking it would make the record worthless: the whole reason this
     * flag is stored is to be able to answer "did this person agree?" a year
     * from now, and a box the visitor never touched answers nothing.
     */
    consent: t(
      "Layihələr haqqında məktub almağa razıyam",
      "Projeler hakkında e-posta almayı kabul ediyorum",
      "I agree to receive emails about projects",
      "ვეთანხმები პროექტების შესახებ წერილების მიღებას",
      "Согласен получать письма о проектах",
    ),
    /** Optional, and labelled so — see the note on `form` above. */
    message: t(
      "Nə axtarırsınız? (istəyə görə)",
      "Ne arıyorsunuz? (isteğe bağlı)",
      "What are you looking for? (optional)",
      "რას ეძებთ? (სურვილისამებრ)",
      "Что вы ищете? (необязательно)",
    ),
    // Budget has its own question now, and "city" was one of the words the
    // agency stopped using: it covers the whole country.
    messageHint: t(
      "Otaq sayı, yer - nə bilirsinizsə",
      "Oda sayısı, konum - ne biliyorsanız",
      "Number of rooms, location - whatever you already know",
      "ოთახების რაოდენობა, ლოკაცია - რაც იცით",
      "Количество комнат, локация - что уже знаете",
    ),
    submit: t("Göndər", "Gönder", "Send", "გაგზავნა", "Отправить"),
    sending: t(
      "Göndərilir…",
      "Gönderiliyor…",
      "Sending…",
      "იგზავნება…",
      "Отправляем…",
    ),
    successTitle: t(
      "Aldıq, təşəkkür edirik",
      "Aldık, teşekkürler",
      "Received, thank you",
      "მივიღეთ, გმადლობთ",
      "Получили, спасибо",
    ),
    // "We will be in touch", not "we will call": the visitor may have just
    // asked for Telegram.
    successBody: t(
      "Bir iş günü ərzində sizinlə əlaqə saxlayacağıq. Tələsirsinizsə, WhatsApp-a yazın - daha tez cavab verərik.",
      "Bir iş günü içinde size ulaşacağız. Acele ediyorsanız WhatsApp'tan yazın - daha hızlı dönüş yaparız.",
      "We will be in touch within one working day. If it is urgent, write on WhatsApp - the answer comes faster there.",
      "ერთ სამუშაო დღეში დაგიკავშირდებით. თუ სასწრაფოა, მოგვწერეთ WhatsApp-ზე - იქ უფრო სწრაფად გიპასუხებთ.",
      "Свяжемся с вами в течение рабочего дня. Если срочно - напишите в WhatsApp, там ответим быстрее.",
    ),
    errorRequired: t(
      "Adınızı və telefon nömrənizi yazın.",
      "Adınızı ve telefon numaranızı yazın.",
      "Please enter your name and phone number.",
      "მიუთითეთ სახელი და ტელეფონის ნომერი.",
      "Укажите имя и номер телефона.",
    ),
    errorFailed: t(
      "Göndərilmədi. Yenidən cəhd edin və ya WhatsApp-a yazın.",
      "Gönderilemedi. Tekrar deneyin ya da WhatsApp'tan yazın.",
      "It did not send. Try again, or write on WhatsApp.",
      "ვერ გაიგზავნა. სცადეთ ხელახლა ან მოგვწერეთ WhatsApp-ზე.",
      "Не отправилось. Попробуйте снова или напишите в WhatsApp.",
    ),
    /** Honest and short. There is no privacy policy page to link to yet. */
    note: t(
      "Nömrənizi yalnız bu sorğuya cavab vermək üçün saxlayırıq.",
      "Numaranızı yalnızca bu talebe dönmek için saklıyoruz.",
      "We keep your number only to answer this enquiry.",
      "ნომერს მხოლოდ ამ მოთხოვნაზე პასუხისთვის ვინახავთ.",
      "Мы храним номер только чтобы ответить на этот запрос.",
    ),
  },

  /**
   * The investment tour.
   *
   * A second thing the agency sells, and it is not a property: a foreign
   * investor is flown in, met, driven round a shortlist and walked through the
   * closing. It sits directly before the contact section because it is the
   * highest-intent thing on the page — a visitor willing to book a flight is
   * further along than one willing to send a message — and because its form
   * asks for more than the call-back form below it does.
   *
   * The `when` options are a fixed set rather than a list of month names.
   * Months would have to be generated from a clock, and the clock that
   * prerenders this page is not the one that hydrates it; an investor choosing
   * between "soon" and "still thinking" is also answering the question the
   * office actually needs answered.
   */
  tour: {
    eyebrow: t(
      "İnvestisiya turu",
      "Yatırım turu",
      "Investment Tour",
      "საინვესტიციო ტური",
      "Инвестиционный тур",
    ),
    title: t(
      "Gürcüstan üzrə investisiya turu",
      "Gürcistan yatırım turu",
      "An investment tour of Georgia",
      "საინვესტიციო ტური საქართველოში",
      "Инвестиционный тур по Грузии",
    ),
    description: t(
      "Gürcüstana gəlin və layihələri yerində qiymətləndirin. Hava limanında qarşılanmadan obyekt baxışlarına və sövdələşmənin müşayiətinə qədər hər şeyi biz təşkil edirik. Sizə yalnız uyğun variantı seçmək qalır.",
      "Gürcistan’a gelin ve projeleri yerinde değerlendirin. Havalimanı karşılamasından proje ziyaretlerine ve işlem sürecine kadar her şeyi biz organize ediyoruz. Size yalnızca uygun seçeneği belirlemek kalıyor.",
      "Come to Georgia and assess the projects in person. We organise everything: airport pickup, property viewings and transaction support. You only need to choose the option that suits you.",
      "ჩამოდით საქართველოში და პროექტები ადგილზე შეაფასეთ. ჩვენ ვაორგანიზებთ ყველაფერს: აეროპორტში დახვედრას, ობიექტების დათვალიერებას და გარიგების მხარდაჭერას. თქვენ მხოლოდ შესაფერისი ვარიანტის არჩევა დაგრჩებათ.",
      "Приезжайте и оцените проекты лично. Мы организуем всё: встречу в аэропорту, просмотры объектов и сопровождение сделки. Вам остаётся выбрать подходящий вариант.",
    ),

    step1Title: t(
      "Qarşılama və yerləşmə",
      "Karşılama ve konaklama",
      "Meet and greet",
      "დახვედრა და განთავსება",
      "Встреча и размещение",
    ),
    step1Body: t(
      "Hava limanında qarşılayırıq, transferi və rahat yerləşməni təşkil edirik. Tanımadığınız şəhərdə maşın axtarmayacaqsınız.",
      "Havalimanında karşılıyoruz, transferi ve konforlu konaklamayı ayarlıyoruz. Tanımadığınız bir şehirde araç aramayacaksınız.",
      "We meet you at the airport and arrange the transfer and a comfortable place to stay. You will not be looking for a car in a city you do not know.",
      "ხვდებით აეროპორტში, ვაწყობთ ტრანსფერს და კომფორტულ განთავსებას. უცნობ ქალაქში მანქანის ძებნა არ მოგიწევთ.",
      "Встречаем в аэропорту, организуем трансфер и комфортное размещение. Искать машину в незнакомом городе не придётся.",
    ),
    step2Title: t(
      "Seçilmiş obyektlərə şəxsi tur",
      "Seçkin birimlere özel tur",
      "A private tour of the shortlist",
      "რჩეული ობიექტების ექსკურსია",
      "Частный тур по отобранным объектам",
    ),
    step2Body: t(
      "Gəlişinizdən əvvəl büdcə və məqsədlərinizə uyğun layihələri seçirik ki, yerində yalnız uyğun variantlara baxasınız. Layihəni, hazır mənzilləri, tikintinin gedişini və ətraf ərazini şəxsən qiymətləndirə bilərsiniz.",
      "Gelmeden önce bütçenize ve hedeflerinize uygun projeleri seçiyoruz; böylece yalnızca size uygun seçenekleri yerinde inceliyorsunuz. Projeyi, hazır daireleri, inşaatın ilerleyişini ve çevreyi bizzat değerlendirebilirsiniz.",
      "Before you arrive, we select projects based on your budget and goals, so you only visit relevant options. You can assess the project, completed units, construction progress and neighbourhood in person.",
      "თქვენს ჩამოსვლამდე შევარჩევთ პროექტებს თქვენი ბიუჯეტისა და მიზნების მიხედვით, რათა ადგილზე მხოლოდ შესაბამის ვარიანტებს გაეცნოთ. პირადად შეძლებთ პროექტის, დასრულებული ბინების, მშენებლობის მიმდინარეობისა და უბნის შეფასებას.",
      "До вашего приезда мы подберём проекты под ваш бюджет и цели, чтобы на месте смотреть только подходящие варианты. Вы сможете оценить сам проект, готовые квартиры, ход строительства и район лично.",
    ),
    step3Title: t(
      "Hüquqi müşayiət və sənədləşmə",
      "Hukuki destek ve tapu",
      "Legal and closing support",
      "იურიდიული თანხლება და გარიგება",
      "Юридическое сопровождение и сделка",
    ),
    step3Body: t(
      "Müqaviləni yoxlayır, notarius və Ədliyyə Evində sizi müşayiət edir, ödənişin bank köçürməsi və ya kriptovalyuta ilə təşkilinə kömək edirik.",
      "Sözleşmeyi kontrol ediyor, noter ve Adalet Evi işlemlerinde size eşlik ediyor, banka havalesi veya kripto para ile ödemenin organize edilmesine yardımcı oluyoruz.",
      "We review the contract, accompany you to the notary and Public Service Hall, and help organise payment by bank transfer or cryptocurrency.",
      "ვამოწმებთ ხელშეკრულებას, გახლავართ ნოტარიუსთან და იუსტიციის სახლში და გეხმარებით გადახდის ორგანიზებაში საბანკო გადარიცხვით ან კრიპტოვალუტით.",
      "Проверяем договор, сопровождаем вас у нотариуса и в Доме юстиции и помогаем организовать расчёт банковским переводом или криптовалютой.",
    ),

    /** The booking form. Name, phone and the buttons reuse `dict.form`. */
    formTitle: t(
      "Tur üçün yer ayırın",
      "Tur için yer ayırın",
      "Reserve a place on a tour",
      "დაჯავშნეთ ტური",
      "Забронируйте тур",
    ),
    formDescription: t(
      "Nə vaxt gəlmək istədiyinizi və büdcənizi yazın - proqramı sizin üçün hazırlayıb göndərək.",
      "Ne zaman gelmek istediğinizi ve bütçenizi yazın - programı size göre hazırlayıp gönderelim.",
      "Tell us when you would like to come and what your budget is, and we will put a programme together for you.",
      "მიუთითეთ, როდის გინდათ ჩამოსვლა და რა ბიუჯეტით - პროგრამას თქვენზე მოვარგებთ და გამოგიგზავნით.",
      "Укажите, когда хотели бы приехать и с каким бюджетом - программу подготовим под вас и пришлём.",
    ),
    whenLabel: t("Nə vaxt", "Ne zaman", "When", "როდის", "Когда"),
    whenSoon: t(
      "Yaxın iki həftədə",
      "Önümüzdeki iki hafta",
      "Within two weeks",
      "უახლოეს ორ კვირაში",
      "В ближайшие две недели",
    ),
    whenMonth: t(
      "Bir ay ərzində",
      "Bir ay içinde",
      "Within a month",
      "ერთი თვის განმავლობაში",
      "В течение месяца",
    ),
    whenQuarter: t(
      "2-3 ay ərzində",
      "2-3 ay içinde",
      "In two or three months",
      "2-3 თვეში",
      "Через 2-3 месяца",
    ),
    whenPlanning: t(
      "Hələ planlaşdırıram",
      "Henüz planlıyorum",
      "Still planning",
      "ჯერ ვგეგმავ",
      "Пока планирую",
    ),
    submit: t(
      "Tur sorğusu göndər",
      "Tur talebi gönder",
      "Request a tour",
      "ტურის მოთხოვნა",
      "Запросить тур",
    ),
    successBody: t(
      "Tur proqramını və tarixləri bir iş günü ərzində göndərəcəyik. Tələsirsinizsə, WhatsApp-a yazın.",
      "Tur programını ve tarihleri bir iş günü içinde göndereceğiz. Acele ediyorsanız WhatsApp'tan yazın.",
      "We will send the programme and the dates within one working day. If it is urgent, write on WhatsApp.",
      "ტურის პროგრამას და თარიღებს ერთ სამუშაო დღეში გამოგიგზავნით. თუ სასწრაფოა, მოგვწერეთ WhatsApp-ზე.",
      "Программу тура и даты пришлём в течение рабочего дня. Если срочно, напишите в WhatsApp.",
    ),
    /*
     * Tour packages (2026-09-27): their contents are panel data; these are
     * only the words around them.
     */
    packagesTitle: t("Paketlər", "Paketler", "Packages", "პაკეტები", "Пакеты"),
    packagesLead: t(
      "Paket seçin və ya tarixlərinizi yazın, proqramı sizin üçün hazırlayaq.",
      "Bir paket seçin ya da tarihlerinizi yazın, programı size göre hazırlayalım.",
      "Choose a package, or tell us your dates and we will put a programme together for you.",
      "აირჩიეთ პაკეტი, ან მოგვწერეთ თარიღები და პროგრამას თქვენზე მოვარგებთ.",
      "Выберите пакет или напишите даты, и мы соберём программу под вас.",
    ),
    included: t("Daxildir", "Dahil", "Included", "შედის", "Входит"),
    priceOnRequest: t(
      "Qiymət sorğu ilə",
      "Fiyat talep üzerine",
      "Price on request",
      "ფასი მოთხოვნით",
      "Цена по запросу",
    ),
    choosePackage: t(
      "Bu paketi seçin",
      "Bu paketi seç",
      "Choose this package",
      "ამ პაკეტის არჩევა",
      "Выбрать пакет",
    ),
    packageChosen: t("Seçildi", "Seçildi", "Chosen", "არჩეულია", "Выбран"),
    packageLabel: t("Paket", "Paket", "Package", "პაკეტი", "Пакет"),
    packageUndecided: t(
      "Hələ qərar verməmişəm",
      "Henüz karar vermedim",
      "Not decided yet",
      "ჯერ არ გადამიწყვეტია",
      "Ещё не решил(а)",
    ),
    paymentNote: t(
      "Ödəniş proqram sizinlə razılaşdırıldıqdan sonra bank köçürməsi ilə edilir. Onlayn ödəniş yoxdur.",
      "Ödeme, program sizinle netleştikten sonra banka havalesiyle yapılır. Çevrimiçi ödeme yoktur.",
      "Payment is by bank transfer, once the programme is agreed with you. There is no online payment.",
      "გადახდა საბანკო გადარიცხვით ხდება, როცა პროგრამას შეგითანხმებთ. ონლაინ გადახდა არ არის.",
      "Оплата банковским переводом, после того как программа согласована с вами. Онлайн-оплаты нет.",
    ),
    /** On the home page, where the section shows the steps and not the form. */
    readMore: t(
      "Tur haqqında ətraflı",
      "Tur hakkında detaylı",
      "More about the tour",
      "ტურის შესახებ ვრცლად",
      "Подробнее о туре",
    ),
  },

  /**
   * The investor FAQ.
   *
   * Four questions, and they are the four an Azerbaijani or Turkish buyer
   * asks before they ask about a building: may I even own it, must I fly in,
   * what does the state take, and what does *this* agency take. Every one of
   * them is a reason not to enquire, so they are answered before the enquiry
   * is asked for — which is why this sits directly above the contact section.
   *
   * These are statements about Georgian law and about the agency's own
   * commercial terms. They are written to be true and are worth a lawyer's
   * eye before the domain goes public; the wording deliberately avoids
   * absolutes on anything that varies by case.
   */
  faq: {
    eyebrow: t(
      "Xarici investor üçün",
      "Yabancı yatırımcı için",
      "For foreign investors",
      "უცხოელი ინვესტორისთვის",
      "Иностранному инвестору",
    ),
    title: t(
      "Alışdan əvvəl verilən dörd sual",
      "Alımdan önce sorulan dört soru",
      "The four questions asked before buying",
      "ოთხი კითხვა, რომელსაც ყიდვამდე სვამენ",
      "Четыре вопроса перед покупкой",
    ),
    q1: t(
      "Xarici vətəndaş Gürcüstanda əmlak ala bilərmi?",
      "Yabancı uyruklu biri Gürcistan'da mülk alabilir mi?",
      "Can a foreign citizen buy property in Georgia?",
      "შეუძლია თუ არა უცხო ქვეყნის მოქალაქეს ქონების შეძენა საქართველოში?",
      "Может ли иностранный гражданин купить недвижимость в Грузии?",
    ),
    a1: t(
      "Bəli - tam mülkiyyət hüququ ilə, gürcü vətəndaşı ilə eyni şərtlərlə. Yaşayış icazəsi, yerli şirkət və ya ortaq tələb olunmur. Məhdudiyyət yalnız kənd təsərrüfatı torpaqlarına aiddir; mənzillərə və qeyri-kənd təsərrüfatı sahələrinə yox.",
      "Evet - tam mülkiyet hakkıyla, Gürcü vatandaşıyla aynı koşullarda. Oturma izni, yerel şirket veya ortak gerekmiyor. Kısıtlama yalnızca tarım arazileri için geçerli; daireler ve tarım dışı taşınmazlar için değil.",
      "Yes - with full freehold ownership, on the same terms as a Georgian citizen. No residence permit, local company or partner is required. The restriction applies only to agricultural land, not to apartments or non-agricultural property.",
      "დიახ - სრული საკუთრების უფლებით, იმავე პირობებით, რაც საქართველოს მოქალაქეს. ბინადრობის ნებართვა, ადგილობრივი კომპანია ან პარტნიორი საჭირო არ არის. შეზღუდვა მხოლოდ სასოფლო-სამეურნეო მიწას ეხება, არა ბინებს და არასასოფლო ქონებას.",
      "Да - с полным правом собственности, на тех же условиях, что и у гражданина Грузии. Вид на жительство, местная компания или партнёр не нужны. Ограничение касается только сельскохозяйственной земли, но не квартир и не несельскохозяйственной недвижимости.",
    ),
    q2: t(
      "Gürcüstana gəlmədən almaq mümkündürmü?",
      "Gürcistan'a gelmeden satın almak mümkün mü?",
      "Is it possible to buy without travelling to Georgia?",
      "შესაძლებელია თუ არა შეძენა საქართველოში ჩამოსვლის გარეშე?",
      "Можно ли купить, не приезжая в Грузию?",
    ),
    a2: t(
      "Bəli. Adətən notarial etibarnamə ilə: sənəd sizin ölkənizdə notarius tərəfindən təsdiqlənir, apostil alır və Gürcüstanda tərcümə olunur. Qeydiyyat Ədliyyə Evində aparılır və bir neçə iş günü çəkir. Sənədləri biz hazırlayırıq, siz uçmursunuz.",
      "Evet. Genellikle noter vekâletnamesiyle: belge kendi ülkenizde noterde onaylanır, apostil alır ve Gürcistan'da tercüme edilir. Tescil Adalet Evi'nde yapılır ve birkaç iş günü sürer. Belgeleri biz hazırlarız, sizin uçmanız gerekmez.",
      "Yes. Usually by notarised power of attorney: the document is certified before a notary in your country, apostilled, and translated in Georgia. Registration happens at the Public Service Hall and takes a few working days. We prepare the paperwork; you do not need to fly.",
      "დიახ. როგორც წესი, სანოტარო მინდობილობით: დოკუმენტი მოწმდება ნოტარიუსთან თქვენს ქვეყანაში, იღებს აპოსტილს და ითარგმნება საქართველოში. რეგისტრაცია იუსტიციის სახლში ხდება და რამდენიმე სამუშაო დღეს იღებს. დოკუმენტებს ჩვენ ვამზადებთ, თქვენ ჩამოფრენა არ გჭირდებათ.",
      "Да. Обычно по нотариальной доверенности: документ заверяется у нотариуса в вашей стране, получает апостиль и переводится в Грузии. Регистрация проходит в Доме юстиции и занимает несколько рабочих дней. Документы готовим мы - прилетать не нужно.",
    ),
    q3: t(
      "Alışda hansı vergilər var?",
      "Alımda hangi vergiler var?",
      "What taxes apply on purchase?",
      "რა გადასახადები ახლავს შეძენას?",
      "Какие налоги при покупке?",
    ),
    a3: t(
      "Alışın özünə görə vergi yoxdur - Gürcüstanda əmlakın alınmasına köçürmə vergisi tətbiq edilmir. Yalnız reyestrin sabit qeydiyyat haqqı ödənilir. Sonrakı illik əmlak vergisi və icarə gəlirindən vergi sizin gəlirinizdən və statusunuzdan asılıdır - konkret rəqəmi sizin vəziyyətiniz üçün hesablayırıq.",
      "Alımın kendisi için vergi yok - Gürcistan'da taşınmaz ediniminde devir vergisi uygulanmıyor. Yalnızca tapunun sabit tescil ücreti ödenir. Sonraki yıllık emlak vergisi ve kira geliri vergisi gelirinize ve statünüze bağlıdır - kesin rakamı sizin durumunuz için hesaplıyoruz.",
      "None on the purchase itself - Georgia levies no transfer tax on acquiring property. Only the registry's fixed registration fee applies. Annual property tax and tax on rental income afterwards depend on your income and status, and we calculate the exact figure for your case.",
      "თავად შეძენაზე გადასახადი არ არის - საქართველოში ქონების შეძენას გადაცემის გადასახადი არ ახლავს. იხდება მხოლოდ რეესტრის ფიქსირებული სარეგისტრაციო მოსაკრებელი. შემდგომი წლიური ქონების გადასახადი და გაქირავების შემოსავლის გადასახადი თქვენს შემოსავალსა და სტატუსზეა დამოკიდებული - ზუსტ ციფრს თქვენს შემთხვევაზე გამოვთვლით.",
      "На саму покупку - нет: в Грузии не взимается налог на переход права собственности. Оплачивается только фиксированный регистрационный сбор реестра. Дальнейший ежегодный налог на имущество и налог с дохода от аренды зависят от вашего дохода и статуса - точную цифру считаем под ваш случай.",
    ),
    q4: t(
      "Niyə sizin xidmətiniz alıcı üçün 0%-dir?",
      "Neden hizmetiniz alıcı için %0?",
      "Why is your service 0% for the buyer?",
      "რატომ არის თქვენი მომსახურება მყიდველისთვის 0%?",
      "Почему ваши услуги для покупателя 0%?",
    ),
    a4: t(
      "Çünki komissiyanı developer ödəyir, siz yox. Mənzilin qiyməti bizim vasitəmizlə də, birbaşa satış ofisində də eynidir - üstəlik ödəniş yoxdur. Biz bazarı tanımağa, developeri yoxlamağa və sənədləri aparmağa görə ödəniş alırıq, sizdən isə heç nə.",
      "Çünkü komisyonu geliştirici ödüyor, siz değil. Dairenin fiyatı bizim üzerimizden de, doğrudan satış ofisinden de aynı - üzerine ek ödeme yok. Biz pazarı tanımak, geliştiriciyi denetlemek ve evrakı yürütmek için ödeme alıyoruz; sizden hiçbir şey almıyoruz.",
      "Because the developer pays the commission, not you. The price of the apartment is the same through us as it is at the developer's own sales office - there is nothing added. We are paid for knowing the market, checking the developer and carrying the paperwork; you pay us nothing.",
      "იმიტომ, რომ საკომისიოს დეველოპერი იხდის და არა თქვენ. ბინის ფასი ჩვენთანაც იგივეა და პირდაპირ გაყიდვების ოფისშიც - ზედ არაფერი ემატება. ჩვენ გვიხდიან ბაზრის ცოდნაში, დეველოპერის გადამოწმებასა და დოკუმენტების წაყვანაში; თქვენგან - არაფერს.",
      "Потому что комиссию платит застройщик, а не вы. Цена квартиры через нас такая же, как в отделе продаж застройщика - сверху ничего не добавляется. Нам платят за знание рынка, проверку застройщика и ведение документов; с вас - ничего.",
    ),
  },
} as const;

/** Replace `{key}` placeholders in an already-resolved string. */
export function fill(
  template: string,
  values: Record<string, string | number>,
) {
  return Object.entries(values).reduce(
    (out, [key, value]) => out.replaceAll(`{${key}}`, String(value)),
    template,
  );
}
