import type { Localized } from "./i18n";

/**
 * UI chrome strings. Business content (projects, advantages, metrics) lives in
 * lib/data.ts so copy and catalogue can be edited separately.
 *
 * AZ/TR/RU copy is a first pass written for the launch demo — have a native
 * speaker review it before the public domain goes live, especially AZ, which
 * is the default locale the target audience sees first.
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
      "Butik investisiya agentliyi",
      "Butik yatırım ajansı",
      "Boutique investment agency",
      "ბუტიკური საინვესტიციო სააგენტო",
      "Инвестиционное агентство",
    ),
    /** Appended to the eyebrow from sm upwards; dropped on phones. */
    eyebrowPlaces: t(
      "Tbilisi & Batumi",
      "Tiflis & Batum",
      "Tbilisi & Batumi",
      "თბილისი & ბათუმი",
      "Тбилиси и Батуми",
    ),
    title: t(
      "Gürcüstanda eksklüziv daşınmaz əmlak və investisiya portfeli",
      "Gürcistan'da ayrıcalıklı gayrimenkul ve yatırım portföyü",
      "Exclusive Real Estate & Investment Portfolio in Georgia",
      "ექსკლუზიური უძრავი ქონება და საინვესტიციო პორტფელი საქართველოში",
      "Эксклюзивная недвижимость и инвестиционный портфель в Грузии",
    ),
    subtitle: t(
      "Ən yaxşı tərəfdaş developerlərdən seçilmiş elit layihələr — birbaşa qiymətlərlə, tam hüquqi müşayiətlə və investisiyanın real hesablaması ilə.",
      "En iyi iş ortağı geliştiricilerden seçilmiş elit projeler — doğrudan fiyatlarla, eksiksiz hukuki destekle ve yatırımın gerçek hesabıyla.",
      "A curated selection of elite projects from our partner developers — at direct prices, with full legal support and a realistic return calculation.",
      "შერჩეული ელიტური პროექტები საუკეთესო პარტნიორი დეველოპერებისგან — პირდაპირი ფასებით, სრული იურიდიული თანხლებით და ინვესტიციის რეალური გათვლით.",
      "Отобранные элитные проекты от лучших партнёров-застройщиков — по прямым ценам, с полным юридическим сопровождением и реальным расчётом доходности.",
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
      "შერჩეული ლოტი",
      "отобранных лотов",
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
  },

  search: {
    city: t("Şəhər", "Şehir", "City", "ქალაქი", "Город"),
    status: t("Status", "Durum", "Status", "სტატუსი", "Статус"),
    budget: t("Büdcə", "Bütçe", "Budget", "ბიუჯეტი", "Бюджет"),
    submit: t("Axtar", "Ara", "Search", "ძიება", "Найти"),
  },

  filters: {
    anyCity: t(
      "Bütün şəhərlər",
      "Tüm şehirler",
      "All cities",
      "ყველა ქალაქი",
      "Все города",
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

  cities: {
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

  unitTypes: {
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
      "Seçilmiş portfel",
      "Seçkin portföy",
      "Curated showcase",
      "შერჩეული პორტფელი",
      "Избранный портфель",
    ),
    title: t(
      "Seçimini özümüz etdiyimiz layihələr",
      "Seçimini bizzat yaptığımız projeler",
      "Projects we select ourselves",
      "შერჩეული პროექტები, რომლებსაც ჩვენ თვითონ ვირჩევთ",
      "Проекты, которые мы отбираем сами",
    ),
    description: t(
      "Portfelə yalnız developeri, yerləşməsi və maliyyə modeli bizim tərəfimizdən yoxlanılmış layihələr düşür. Hər obyekt üzrə birbaşa qiymət və gəlirliliyin real hesablamasını alırsınız.",
      "Portföye yalnızca geliştiricisini, konumunu ve finansal modelini bizzat incelediğimiz projeler girer. Her birim için doğrudan fiyatı ve getirinin gerçek hesabını alırsınız.",
      "Only projects whose developer, location and financial model we have vetted ourselves make it into the portfolio. For every unit you get the direct price and a realistic return calculation.",
      "პორტფელში მხოლოდ ის პროექტები ხვდება, რომელთა დეველოპერი, ლოკაცია და ფინანსური მოდელი ჩვენ თვითონ შევამოწმეთ. თითოეულ ლოტზე მიიღებთ პირდაპირ ფასს და უკუგების რეალურ გათვლას.",
      "В портфель попадают только проекты, чьего застройщика, локацию и финансовую модель мы проверили сами. По каждому лоту вы получаете прямую цену и реальный расчёт доходности.",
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
      "Portfelin böyük hissəsi qapalıdır və saytda dərc olunmur. Bizə yazın — büdcənizə uyğun variantları göndərək.",
      "Portföyün büyük bölümü kapalıdır ve sitede yayınlanmaz. Bize yazın — bütçenize uygun seçenekleri gönderelim.",
      "A large part of the portfolio is off-market and never published here. Message us and we will send options matched to your budget.",
      "პორტფელის დიდი ნაწილი დახურულია და საიტზე არ ქვეყნდება. მოგვწერეთ და თქვენს ბიუჯეტზე მორგებულ ვარიანტებს გამოგიგზავნით.",
      "Большая часть портфеля закрыта и на сайте не публикуется. Напишите нам — пришлём варианты под ваш бюджет.",
    ),
    showAll: t(
      "Bütün layihələri göstər",
      "Tüm projeleri göster",
      "Show all projects",
      "ყველა პროექტის ჩვენება",
      "Показать все проекты",
    ),
  },

  card: {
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
      "Boş mənzillərə baxın",
      "Boş daireleri görün",
      "See available units",
      "თავისუფალი ლოტების ნახვა",
      "Смотреть свободные лоты",
    ),
    /** Prefilled WhatsApp text. {project} and {city} are substituted. */
    enquiry: t(
      "Salam! {project} layihəsi ({city}) ilə maraqlanıram. Detalları və boş mənzilləri göndərə bilərsinizmi?",
      "Merhaba! {project} projesiyle ({city}) ilgileniyorum. Detayları ve boş daireleri gönderebilir misiniz?",
      "Hello! I am interested in the {project} project ({city}). Could you send the details and available units?",
      "გამარჯობა! დამაინტერესა პროექტი {project} ({city}). შეგიძლიათ გამომიგზავნოთ დეტალები და თავისუფალი ლოტები?",
      "Здравствуйте! Интересует проект {project} ({city}). Можете прислать детали и свободные лоты?",
    ),
  },

  why: {
    eyebrow: t(
      "Niyə Address Realty",
      "Neden Address Realty",
      "Why Address Realty",
      "რატომ Address Realty",
      "Почему Address Realty",
    ),
    title: t(
      "Biz brokerik, developer deyilik — və bu sizin xeyrinizə işləyir",
      "Biz aracıyız, geliştirici değiliz — ve bu sizin lehinize çalışır",
      "We are brokers, not developers — and that works in your favour",
      "ჩვენ ბროკერი ვართ, დეველოპერი არა — და ეს თქვენს სასარგებლოდ მუშაობს",
      "Мы брокеры, а не застройщики — и это работает в вашу пользу",
    ),
    description: t(
      "Satmalı olduğumuz öz binamız yoxdur. Ona görə də anbarımızda olanı yox, investor üçün ən sağlam olanı seçirik.",
      "Satmak zorunda olduğumuz kendi bloğumuz yok. Bu yüzden deposunda olanı değil, yatırımcı için en sağlıklı olanı seçiyoruz.",
      "We have no building of our own that we need to sell. So we pick what is soundest for the investor, not what happens to be in our inventory.",
      "ჩვენ არ გვაქვს საკუთარი კორპუსი, რომელიც უნდა გავყიდოთ. ამიტომ ვირჩევთ იმას, რაც ინვესტორისთვის ყველაზე ჯანსაღია, და არა იმას, რაც ჩვენს საწყობშია.",
      "У нас нет собственного корпуса, который надо продать. Поэтому мы выбираем то, что здоровее для инвестора, а не то, что лежит у нас на складе.",
    ),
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
      "WhatsApp‑a yazın və büdcənizə uyğun seçim alın",
      "WhatsApp'tan yazın ve bütçenize uygun seçkiyi alın",
      "Message us on WhatsApp and get a selection matched to your budget",
      "მოგვწერეთ WhatsApp‑ზე და მიიღეთ შერჩევა თქვენს ბიუჯეტზე",
      "Напишите в WhatsApp и получите подборку под ваш бюджет",
    ),
    description: t(
      "Büdcənizi və məqsədinizi deyin — yaşamaq, yoxsa investisiya üçün — konkret obyektləri qiymətləri, planları və gəlirlilik hesabı ilə göndərək. Konsultasiya pulsuzdur.",
      "Bütçenizi ve amacınızı söyleyin — oturmak için mi yoksa yatırım için mi — somut birimleri fiyatları, planları ve getiri hesabıyla gönderelim. Danışmanlık ücretsizdir.",
      "Tell us your budget and your goal — to live in or to invest — and we will send concrete units with prices, floor plans and a return calculation. The consultation is free.",
      "გვითხარით ბიუჯეტი და მიზანი — საცხოვრებლად თუ ინვესტიციისთვის — და გამოგიგზავნით კონკრეტულ ლოტებს ფასებით, გეგმებით და უკუგების გათვლით. კონსულტაცია უფასოა.",
      "Назовите бюджет и цель — для жизни или для инвестиций — и мы пришлём конкретные лоты с ценами, планировками и расчётом доходности. Консультация бесплатна.",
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
      "Salam! Address Realty-nin investisiya layihələri ilə maraqlanıram.",
      "Merhaba! Address Realty yatırım projeleriyle ilgileniyorum.",
      "Hello! I am interested in Address Realty's investment projects.",
      "გამარჯობა! დამაინტერესა Address Realty-ის საინვესტიციო პროექტები.",
      "Здравствуйте! Интересуют инвестиционные проекты Address Realty.",
    ),
  },

  footer: {
    about: t(
      "Butik investisiya agentliyi. Tbilisi və Batumidə seçilmiş elit layihələr — birbaşa qiymətlərlə və tam hüquqi müşayiətlə.",
      "Butik yatırım ajansı. Tiflis ve Batum'da seçilmiş elit projeler — doğrudan fiyatlarla ve eksiksiz hukuki destekle.",
      "A boutique investment agency. Curated elite projects in Tbilisi and Batumi — at direct prices and with full legal support.",
      "ბუტიკური საინვესტიციო სააგენტო. შერჩეული ელიტური პროექტები თბილისსა და ბათუმში — პირდაპირი ფასებით და სრული იურიდიული თანხლებით.",
      "Бутиковое инвестиционное агентство. Отобранные элитные проекты в Тбилиси и Батуми — по прямым ценам и с полным юридическим сопровождением.",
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
      "© {year} Address Realty. Bütün hüquqlar qorunur.",
      "© {year} Address Realty. Tüm hakları saklıdır.",
      "© {year} Address Realty. All rights reserved.",
      "© {year} Address Realty. ყველა უფლება დაცულია.",
      "© {year} Address Realty. Все права защищены.",
    ),
  },
  rooms: {
    living: t("Qonaq otağı", "Salon", "Living", "მისაღები", "Гостиная"),
    kitchen: t("Mətbəx", "Mutfak", "Kitchen", "სამზარეულო", "Кухня"),
    master: t(
      "Əsas yataq otağı",
      "Ebeveyn yatak odası",
      "Master bedroom",
      "მთავარი საძინებელი",
      "Основная спальня",
    ),
    bedroom: t("Yataq otağı", "Yatak odası", "Bedroom", "საძინებელი", "Спальня"),
    bath: t("Sanitar qovşaq", "Banyo", "Bathroom", "სველი წერტილი", "Санузел"),
    hall: t("Dəhliz", "Antre", "Hall", "დერეფანი", "Прихожая"),
    balcony: t("Balkon", "Balkon", "Balcony", "აივანი", "Балкон"),
    terrace: t("Terasa", "Teras", "Terrace", "ტერასა", "Терраса"),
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
    plansHeading: t(
      "Mənzil tipologiyası və planlar",
      "Daire tipolojisi ve planlar",
      "Layouts and floor plans",
      "ბინების ტიპოლოგია და გეგმარებები",
      "Типология квартир и планировки",
    ),
    plansNote: t(
      "Planlar sxematikdir və nisbətləri göstərir. Dəqiq ölçüləri olan rəsmi cizgiləri sorğu ilə göndəririk.",
      "Planlar şematiktir ve oranları gösterir. Kesin ölçüleri içeren resmî çizimleri talep üzerine gönderiyoruz.",
      "Plans are schematic and show proportions. Official drawings with exact dimensions are sent on request.",
      "გეგმები სქემატურია და პროპორციებს აჩვენებს. ზუსტი ზომების მქონე ოფიციალურ ნახაზებს მოთხოვნისამებრ გიგზავნით.",
      "Планы схематичные и показывают пропорции. Официальные чертежи с точными размерами отправляем по запросу.",
    ),
    planArea: t("Sahə", "Alan", "Area", "ფართობი", "Площадь"),
    planPrice: t(
      "Bu tipdən başlayan qiymət",
      "Bu tipte başlangıç fiyatı",
      "Starting price for this layout",
      "საწყისი ფასი ამ ტიპზე",
      "Стартовая цена этого типа",
    ),
    ctaHeading: t(
      "Bu mənzil tipi üzrə detalları alın",
      "Bu daire tipi için detayları alın",
      "Get the details for this layout",
      "მიიღეთ დეტალები ამ ბინის ტიპზე",
      "Получите детали по этому типу",
    ),
    ctaBody: t(
      "Rəsmi plan, mərtəbə üzrə mövcud mənzillər və ödəniş şərtlərini WhatsApp-a göndərək.",
      "Resmî plan, kat bazında boş daireler ve ödeme koşullarını WhatsApp'tan gönderelim.",
      "We will send the official plan, the units still available per floor and the payment terms on WhatsApp.",
      "გამოგიგზავნით ოფიციალურ გეგმას, სართულების მიხედვით თავისუფალ ბინებსა და გადახდის პირობებს WhatsApp-ზე.",
      "Пришлём официальный план, свободные квартиры по этажам и условия оплаты в WhatsApp.",
    ),
    ctaButton: t(
      "WhatsApp-da soruş",
      "WhatsApp'tan sor",
      "Ask on WhatsApp",
      "კითხვა WhatsApp-ზე",
      "Спросить в WhatsApp",
    ),
    /** {project}, {city}, {unit}, {area} are substituted. */
    unitEnquiry: t(
      "Salam! {project} ({city}) layihəsində {unit} tipi, təxminən {area} m² maraqlandırır. Planı, mövcud mənzilləri və ödəniş şərtlərini göndərə bilərsinizmi?",
      "Merhaba! {project} ({city}) projesinde {unit} tipi, yaklaşık {area} m² ilgimi çekiyor. Planı, boş daireleri ve ödeme koşullarını gönderebilir misiniz?",
      "Hello! I am interested in the {unit} layout, about {area} m², at {project} ({city}). Could you send the plan, available units and payment terms?",
      "გამარჯობა! დამაინტერესა {unit} ტიპი, დაახლოებით {area} მ², პროექტში {project} ({city}). შეგიძლიათ გამომიგზავნოთ გეგმა, თავისუფალი ბინები და გადახდის პირობები?",
      "Здравствуйте! Интересует тип {unit}, около {area} м², в проекте {project} ({city}). Можете прислать план, свободные квартиры и условия оплаты?",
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
      "Layihə portfeldən çıxarılmış ola bilər, ya da ünvan dəyişib. Portfelə baxın — və ya bizə yazın, axtardığınız layihəni tapaq.",
      "Proje portföyden çıkarılmış ya da adres değişmiş olabilir. Portföye göz atın — veya bize yazın, aradığınız projeyi bulalım.",
      "The project may have been withdrawn from the portfolio, or the address may have changed. Browse the portfolio — or write to us and we will find the project you were looking for.",
      "პროექტი შესაძლოა პორტფელიდან მოიხსნა, ან მისამართი შეიცვალა. დაათვალიერეთ პორტფელი — ან მოგვწერეთ და ვიპოვით პროექტს, რომელსაც ეძებდით.",
      "Возможно, проект убран из портфеля или адрес изменился. Посмотрите портфель — или напишите нам, и мы найдём проект, который вы искали.",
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
      "Səhifə yüklənə bilmədi. Yenidən cəhd edin — problem davam edərsə, birbaşa bizə yazın.",
      "Sayfa yüklenemedi. Tekrar deneyin — sorun sürerse doğrudan bize yazın.",
      "The page could not be loaded. Try again — if it keeps happening, write to us directly.",
      "გვერდი ვერ ჩაიტვირთა. სცადეთ ხელახლა — თუ პრობლემა გრძელდება, პირდაპირ მოგვწერეთ.",
      "Страница не загрузилась. Попробуйте ещё раз — если проблема повторяется, напишите нам напрямую.",
    ),
    retry: t(
      "Yenidən cəhd et",
      "Tekrar dene",
      "Try again",
      "ხელახლა ცდა",
      "Попробовать снова",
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
