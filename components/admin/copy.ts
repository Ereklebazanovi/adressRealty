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
import type {
  LeadBudget,
  LeadChannel,
  LeadPlacement,
  LeadPreferredChannel,
  LeadPurpose,
  LeadStatus,
} from "@/lib/leads";
import type { ContactSource } from "@/lib/contacts";
// Type-only, and deliberately: this module is imported by the admin *pages*,
// which are server components. A value import from `./ui` would pull that
// client boundary into their module graph for the sake of a string union.
import type { Tone } from "./ui";

/**
 * Admin panel copy — Georgian only, on purpose.
 *
 * The public site is five languages because its audience is five audiences.
 * The panel has one: the brokers in the office. Keeping its strings out of
 * `lib/dictionary.ts` means adding a column to the leads table does not mean
 * commissioning five translations first.
 *
 * Every label on a control says what that control does to *this* system, not
 * what kind of control it is. "შენახვა" is true of nine buttons in the panel
 * and tells a broker nothing; "პროექტის შენახვა" is true of one.
 */

/** The panel speaks Georgian, so localized site values resolve against it. */
const ADMIN_LOCALE: Locale = "ka";

export const ui = {
  panel: "ადმინ-პანელი",

  /*
   * The two halves of the panel.
   *
   * Flat nav items read as unrelated screens; named in two groups, the panel
   * states its own shape - four about people moving through a pipeline, two
   * about what the site says.
   */
  navWork: "სამუშაო",
  navSite: "საიტი",

  signIn: "შესვლა",
  signOut: "გასვლა",
  email: "ელ. ფოსტა",
  password: "პაროლი",
  signingIn: "მიმდინარეობს…",
  loginTitle: "ბროკერის პანელი",
  loginBody: "შესვლა მხოლოდ სამუშაო ექაუნთით.",
  checking: "მოწმდება…",

  /**
   * The section's name in the nav and on its page. "მოთხოვნები" rather than
   * the loanword "ლიდები", which the office does not say out loud. Its first
   * view is "ფორმები" (`viewRequests`), so the section and the tab inside it
   * never share a name.
   */
  leads: "მოთხოვნები",
  /*
   * Names the page and stops. The two views underneath each carry their own
   * sentence, and a third one above them would be read as describing whichever
   * half happened to be open.
   */
  leadsLead: "საიტიდან შემოსული ყველაფერი, ახლიდან ძველისკენ.",
  leadsEmpty: "მოთხოვნები ჯერ არ არის.",
  leadsEmptyFiltered: "ამ სტატუსით მოთხოვნა არ არის.",
  filterAll: "ყველა",
  loading: "იტვირთება…",
  live: "რეალურ დროში",
  /* The button on the missing-index error. Firestore's link does the rest. */
  createIndex: "ინდექსის შექმნა Firebase-ში",

  /* --------------------------- the two views ----------------------------- */

  /*
   * Two words that have to carry the whole distinction, because the panel
   * cannot explain it twice on every row. "ფორმები" is somebody who wrote and
   * is waiting; "აქტივობა" is somebody moving. One is a task, the other is a
   * number. Not "მოთხოვნები" for the first: that is the whole section's name.
   */
  viewRequests: "ფორმები",
  viewActivity: "აქტივობა",
  requestsLead:
    "ვიზიტორმა სახელი და ნომერი დატოვა და პასუხს ელოდება. თითოეულზე ოფისს წერილიც მოსდის.",
  activityLead:
    "ვიზიტორი საიტიდან WhatsApp-ზე, ტელეფონზე ან ფოსტაზე გადავიდა. საუბარი უკვე იქ მიდის - აქ ჩანს, რა მუშაობს.",
  requestsEmpty: "ფორმით შემოსული მოთხოვნა ჯერ არ არის.",
  activityEmpty: "გადასვლა ჯერ არ არის.",
  activityEmptyFiltered: "ამ არხით ჩანაწერი არ არის.",
  /* The strip above the table: which projects the clicks are actually about. */
  activityTop: "ყველაზე ხშირი",
  /* Said once, under the activity table, instead of on every dead row. */
  activityNoContact:
    "ამ ჩანაწერებს საკონტაქტო მონაცემი არ აქვს: ვიზიტორმა საიტი დატოვა და მისი ნომერი WhatsApp-ში ან ტელეფონშია, პანელში არა.",

  colDate: "თარიღი",
  colProject: "პროექტი / კონტაქტი",
  colUnit: "ბინა",
  colChannel: "არხი",
  colLanguage: "ენა",
  colStatus: "სტატუსი",
  colPlacement: "საიდან",

  noProject: "-",
  noUnit: "-",
  statusLabel: "სტატუსის განახლება",

  /** Shown beside a lead that gave an address. */
  leadConsent: "თანხმობით",
  leadPromote: "კონტაქტებში დამატება",
  leadPromoteRetry: "ვერ დაემატა, სცადეთ ხელახლა",
  leadPromoted: "დაემატა",
  leadInContacts: "უკვე კონტაქტებშია",
  continueVip: "VIP პროცესის გაგრძელება",

  whatsappReply: "WhatsApp-ზე პასუხი",
  /** Where a tour booking names a package, in place of a project. */
  tourPackage: "ტურის პაკეტი",
  /** On a request row, before the broker the visitor asked for. */
  leadBroker: "ბროკერი",
  viberReply: "Viber-ზე პასუხი",
  telegramReply: "Telegram-ზე პასუხი",
  /** The tooltip on a lead's "Viber · ინვესტიცია · $1M-5M" line. */
  leadAnswersTitle: "ვიზიტორის პასუხები ფორმაში: დაკავშირების გზა, მიზანი, ბიუჯეტი",

  /* ------------------------------ settings ------------------------------- */

  settings: "პარამეტრები",
  settingsLead:
    "ის მნიშვნელობები, რომლებსაც ოფისი დეველოპერის გარეშე ცვლის. ყველა სხვა ტექსტი repo-შია.",
  saveSettings: "პარამეტრების შენახვა",
  saving: "ინახება…",
  saved: "შენახულია",
  revert: "ცვლილებების დაბრუნება",

  settingsRate: "ლარის კურსი",
  settingsRateLabel: "სარეზერვო კურსი: 1 USD = ? GEL",
  settingsRateHint:
    "საიტი ეროვნული ბანკის კურსს იყენებს. ეს ველი მხოლოდ მაშინ მუშაობს, თუ ეროვნული ბანკი არ პასუხობს.",
  /** The live rate, above the fallback field, so nobody edits the wrong number. */
  settingsNbgLive: (rate: string, day: string) =>
    `ეროვნული ბანკი, ${day}: 1 USD = ${rate} ₾. საიტი ამ კურსს იყენებს.`,
  settingsNbgDown:
    "ეროვნული ბანკი ახლა არ პასუხობს. სანამ არ უპასუხებს, საიტი ქვემოთ მითითებულ კურსს იყენებს.",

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
    "მხოლოდ ციფრები. ოფისის ნომრისგან განსხვავებული შეიძლება იყოს. საიტის ყველა WhatsApp ღილაკი აქ მიდის.",
  /*
   * The only field here a broker cannot verify by reading it: twelve digits
   * open either the office's chat or a stranger's, and nothing on screen says
   * which until somebody presses it.
   */
  settingsWhatsappTest: "შესამოწმებლად დააჭირეთ - ნახავთ, ვის ჩატი იხსნება:",
  settingsEmail: "ელ. ფოსტა",
  settingsSocial: "სოციალური ქსელები (/links)",
  settingsSocialHint: "ჩასვით ქსელის სრული https:// ბმული. ცარიელი ველი გვერდზე არ გამოჩნდება.",
  settingsSocialInvalid: "ბმული უნდა იწყებოდეს https://-ით და შესაბამისი სოციალური ქსელის მისამართზე მიდიოდეს.",

  /*
   * The answer to the question this screen was asked most.
   *
   * Every field renders identically whether its value is the one the site is
   * serving or the one the repo holds as a fallback, because `parseSettings`
   * fills the gaps - so "which number is actually live?" had no answer on
   * screen. Now the exception is labelled.
   */
  settingsFromCode: "შეუნახავი",
  settingsFromCodeHint:
    "ეს მნიშვნელობა ჯერ შენახული არ არის: საიტი ნაგულისხმევს აჩვენებს. შეინახეთ, რომ საიტზე ზუსტად ეს გამოჩნდეს.",

  settingsPreview: "როგორც ვიზიტორი დაინახავს",
  settingsPropagation:
    "შენახვისთანავე აისახება საიტზე.",
  settingsUpdated: "ბოლო ცვლილება",
  settingsLoadError: "პარამეტრების წაკითხვა ვერ მოხერხდა.",
  settingsSaveError: "შენახვა ვერ მოხერხდა. სცადეთ ხელახლა.",
  settingsInvalidRate: "კურსი უნდა იყოს 0.5-დან 20-მდე.",

  /* ------------------------------- offers -------------------------------- */

  /**
   * Named for what the screen does rather than "შეთავაზება": that word now
   * belongs to the personal offers tab beside it (`selectionsNav`), and two
   * tabs both saying "offer" made a broker click to find out which was which.
   * The screen still has a WhatsApp mode; "(Email)" names what it is for.
   */
  offers: "მესიჯების გაგზავნა",
  offersLead:
    "აირჩიეთ ადრესატი და პროექტი, შეამოწმეთ ტექსტი და გახსენით ჩატი ან გააგზავნეთ წერილი.",
  offerTo: "კლიენტის ელ. ფოსტა",
  offerToHint: "ერთი მისამართი. პასუხი პირდაპირ თქვენს ფოსტაზე მოვა.",
  offerProject: "პროექტი",
  offerLocale: "წერილის ენა",
  offerLocaleHint: "აირჩიეთ ის ენა, რომელზეც კლიენტი დაგიკავშირდათ.",
  offerPlan: "ბინა",
  offerPlanAny: "მთლიანი პროექტი (კონკრეტული ბინის გარეშე)",
  offerPlanHint:
    "თუ ბინას აირჩევთ, წერილში მისი ფართი და ფასი ჩაჯდება პროექტის მინიმუმის ნაცვლად.",
  offerNote: "პირადი მიმართვა",
  offerNoteHint:
    "არასავალდებულო. იწერება ფაქტებს ზემოთ. თუ ცარიელია, სტანდარტული ტექსტი ჩაჯდება.",
  offerNotePlaceholder: "როგორც შევთანხმდით, გიგზავნით...",
  offerPreview: "წერილის გადახედვა",
  offerPreviewNote: "კლიენტი ზუსტად ამას მიიღებს.",
  offerSend: "შეთავაზების გაგზავნა",
  offerSending: "იგზავნება…",
  offerSent: "გაიგზავნა",
  offerSentBody: "წერილი წარმატებით გაიგზავნა მისამართზე",
  offerAnother: "ახალი შეთავაზება",
  offerNoProjects:
    "პორტფელი ცარიელია. ჯერ პროექტი დაამატეთ, მერე შეთავაზების გაგზავნა იქნება შესაძლებელი.",
  offerBadEmail: "მისამართი არასწორია.",
  offerNeedProject: "აირჩიეთ პროექტი.",
  offerFailed: "გაგზავნა ვერ მოხერხდა. სცადეთ ხელახლა.",
  offerNoAccess: "ამ მოქმედების უფლება არ გაქვთ. გამოდით და ხელახლა შედით.",
  /**
   * Shown under the send button rather than in a callout.
   *
   * A broker needs to know the reply comes to them personally, because it
   * changes what they write: an offer signed by a person who will answer it
   * reads differently from one sent by an office tray nobody watches.
   */
  offerReplyNote: "პასუხი მოვა იმ მისამართზე, რომლითაც პანელში ხართ შესული.",

  history: "გაგზავნილები",
  historyLead:
    "ყველა შეთავაზება, რომელიც ამ პანელიდან გავიდა. ეძებეთ მისამართით, სანამ მეორედ მისწერდით.",
  historyLink: "გაგზავნილების ისტორია",
  historyEmpty: "ჯერ არაფერი გაგზავნილა.",
  historyNoMatch: "ამ ძიებით ჩანაწერი არ მოიძებნა.",
  historySearch: "მისამართი, პროექტი ან ბროკერი",
  historyBy: "ვინ გაგზავნა",
  historyLoadError: "ისტორიის წაკითხვა ვერ მოხერხდა.",

  /* ------------------------ personal selections ------------------------ */

  /*
   * The panel calls these "offers" - a sales word, for the thing a broker
   * sends. The code and the collection still say "selection", which is what
   * the client's page calls it ("selected for you"); only the broker-facing
   * copy changed.
   */
  selections: "პერსონალური შეთავაზებები",
  /** The nav's shorter name for it: it has to fit a phone's bottom bar. */
  selectionsNav: "შეთავაზებები",
  selectionsLead:
    "კლიენტისთვის შერჩეული ბინები და ნახვის სტატუსი. გახსნის დროს ხედავთ რეალურ დროში.",
  /** Beside a plus icon, which is the "+" of it. */
  selectionNew: "შეთავაზების მომზადება",
  selectionNewLead:
    "აირჩიეთ კლიენტი და 1-4 ბინა. კლიენტი მიიღებს პერსონალურ ბმულს თავის ენაზე, სადაც ბინები გვერდიგვერდ ჩანს.",

  selStepRecipient: "ვის უგზავნით",
  selRecipientHint:
    "არასავალდებულო. ტელეფონი და ელფოსტა ბმულის გვერდზე არასდროს ჩანს - მხოლოდ მიმართვის სახელი.",
  selRecipientContact: "კონტაქტებიდან",
  selRecipientManual: "ხელით",
  selSearchContacts: "სახელი ან ნომერი",
  selNoContactMatch: "ასეთი კონტაქტი ვერ მოიძებნა.",
  selChangeContact: "შეცვლა",
  selManualName: "სახელი",
  selManualPhone: "WhatsApp ნომერი",
  selManualPhoneHint: "არასავალდებულო. მის გარეშე ბმულს თავად ჩასვამთ ჩატში.",
  selSaveContact: "კონტაქტებში შენახვა",
  selAddressAs: "როგორ მივმართოთ გვერდზე",
  selAddressAsHint:
    "სათაურში ჩაჯდება: „ნინო, ეს ბინები თქვენთვის შევარჩიეთ“. ცარიელი ნიშნავს სახელის გარეშე.",

  selStepLanguage: "ენა",
  selLanguageHint: "ბმულის გვერდი და WhatsApp-ის ტექსტი ამ ენაზე იქნება.",
  selLanguageMissing: "ამ კონტაქტს ენა არ აქვს მითითებული. აირჩიეთ.",
  selLanguagePick: "აირჩიეთ ენა",
  selSaveLocale: "ენის კონტაქტზეც შენახვა",

  selStepApartments: "ბინები",
  selApartmentsHint:
    "1-დან 4-მდე, შეიძლება სხვადასხვა პროექტიდან. გაყიდულს ვერ აირჩევთ.",
  selSearchApartments: "პროექტი ან ლოკაცია",
  selPlanNoId:
    "ამ ბინას ჯერ ნომერი არ აქვს. გახსენით პროექტი და შეინახეთ.",
  selNoApartments: "გამოქვეყნებული ბინა ვერ მოიძებნა.",

  selStepNotes: "კომენტარები",
  selNotesHint:
    "არასავალდებულო. კლიენტის ენაზე დაწერეთ. კონკრეტული ბინის სპეციალური ფასიც აქ ჩაწერეთ.",
  selIntro: "შესავალი ტექსტი",
  selIntroPlaceholder: "როგორც ვისაუბრეთ, რამდენიმე ვარიანტი შეგირჩიეთ.",
  selNote: "კომენტარი ამ ბინაზე",
  selNotePlaceholder: "იდეალური ხედი მე-12 სართულიდან",
  selMoveUp: "ზემოთ აწევა",
  selRemove: "ამოღება",
  selTranslate: "ქართულიდან თარგმნა",
  selTranslateHint:
    "ველებში ქართულად დაწერილ ტექსტს არჩეულ ენაზე თარგმნის და ჩაანაცვლებს. ავტომატური თარგმანია - წაიკითხეთ გაგზავნამდე.",

  selStepReview: "გადახედვა",
  selWaPreview: "WhatsApp-ის ტექსტი",
  selWaPreviewNote:
    "ფასები ტექსტში არ წერია: ისინი ბმულზეა და ყოველთვის მიმდინარეა.",
  selWaTooLong:
    "ტექსტი ძალიან გრძელია WhatsApp-ის ბმულისთვის. შეამოკლეთ შესავალი.",
  selCreate: "ბმულის შექმნა",
  selNeedApartment: "აირჩიეთ სულ მცირე ერთი ბინა.",
  selNeedLocale: "აირჩიეთ ენა.",
  selCreateFailed: "შექმნა ვერ მოხერხდა. სცადეთ ხელახლა.",
  /**
   * PERMISSION_DENIED on create almost always means the rules copy in the
   * repository has not been published yet - see the header of
   * firestore.rules. Said outright, because "try again" would be a lie.
   */
  selRulesMissing:
    "ბაზამ ჩაწერა უარყო. მიმართეთ საიტის ადმინისტრატორს.",

  selCreated: "ბმული მზადაა",
  selCreatedLead:
    "გახსენით WhatsApp და გააგზავნეთ, ან დააკოპირეთ ბმული. გახსნას სიაში დაინახავთ.",
  selOpenWhatsapp: "WhatsApp-ის გახსნა",
  selCopyLink: "ბმულის კოპირება",
  selCopied: "დაკოპირდა",
  selPreview: "გვერდის ნახვა",
  selPreviewHint: "თქვენი ნახვა გახსნად არ ჩაითვლება.",
  selAllSelections: "ყველა შეთავაზება",
  selContactSaved: "კონტაქტი შეინახა",
  selContactExisted: "ეს ნომერი უკვე კონტაქტებშია - ახალი არ შექმნილა",
  selDuplicateOf: "ასლი შეთავაზებიდან, რომელიც შეიქმნა",
  selDuplicateDropped: (count: number) =>
    `${count} ბინა აღარ არის ხელმისაწვდომი და ასლში არ გადმოვიდა.`,
  selRevokeOriginal: "ძველი ბმულის გაუქმება",
  selRevokeOriginalHint:
    "კლიენტი ძველ ბმულზე ნახავს, რომ შეთავაზება აღარ არის აქტიური.",

  selEdit: "რედაქტირება",
  selEditTitle: "შეთავაზების რედაქტირება",
  selEditLead:
    "ცვლილება ბმულზე მაშინვე გამოჩნდება - ახალი ბმულის გაგზავნა არ სჭირდება. კლიენტი გვერდზე დაინახავს, რომ შეთავაზება განახლდა.",
  selEditRecipient: "ადრესატი",
  selEditFixedHint:
    "ენა და ადრესატი ბმულის ნაწილია - მათი შეცვლა ახალ ბმულს ნიშნავს. ამისთვის სიაში გამოიყენეთ „დუბლირება“.",
  selEditNotFound: "შეთავაზება ვერ მოიძებნა.",
  selEditRevoked: "ეს შეთავაზება გაუქმებულია და მისი რედაქტირება შეუძლებელია.",
  selSave: "ცვლილებების შენახვა",
  selSaved: "ცვლილებები შენახულია",
  selSavedLead:
    "კლიენტი ბმულზე უკვე ახალ ვერსიას ხედავს. თუ გსურთ, შეატყობინეთ WhatsApp-ით.",
  selKeepEditing: "რედაქტირების გაგრძელება",
  selWaEditHint:
    "გაგზავნამდე შეგიძლიათ შეცვალოთ. ბმული ტექსტში უნდა დარჩეს.",
  selWaNoLink: "ტექსტში ბმული აღარ არის - კლიენტი ვერ გახსნის.",
  selEdited: "რედაქტირებულია",
  selNoLongerThere: "აღარ არის პორტფელში",

  selColRecipient: "კლიენტი",
  selColApartments: "ბინები",
  selColStatus: "სტატუსი",
  selOpened: "ნახა",
  selTimes: (count: number) => `${count}-ჯერ`,
  /** The requests export. The title says "all", because the table shows 250. */
  exportRequests: "Excel-ში ჩამოტვირთვა",
  exportRequestsTitle: "ყველა მოთხოვნა ერთ ფაილად, არა მხოლოდ ეკრანზე ნაჩვენები",
  exportFailed: "ფაილი ვერ შეიქმნა. სცადეთ ხელახლა.",
  /** From `HOT_VIEW_COUNT` visits on: the same line, saying what it means. */
  selHot: (count: number) => `ცხელი · ${count}-ჯერ`,
  selHotTitle: "ცალკე ვიზიტებით გახსნა რამდენჯერმე - დროა დარეკვის. ოფისს ამაზე მეილიც მივიდა.",
  selNotOpened: "მოლოდინში (არ გაუხსნია)",
  selRevoked: "გაუქმებული",
  selPriceChanged: "ფასი განახლდა: ბაზაში შეიცვალა ბინის ღირებულება",
  selPriceChangedTitle:
    "ერთი ან მეტი ბინის ფასი გაგზავნის შემდეგ შეიცვალა. კლიენტი ბმულზე ახალ ფასს ხედავს.",
  selGone: "აღარ არის",
  selRevoke: "გაუქმება",
  selRevokeConfirm:
    "გავაუქმოთ ეს ბმული? კლიენტი ნახავს, რომ შეთავაზება აღარ არის აქტიური. დაბრუნება შეუძლებელია.",
  selDuplicate: "დუბლირება",
  selEmpty: "ჯერ არცერთი შეთავაზება არ მომზადებულა.",
  selNoMatch: "ამ ძიებით შეთავაზება არ მოიძებნა.",
  selSearch: "სახელი ან პროექტი",
  selLoadError: "შეთავაზებების წაკითხვა ვერ მოხერხდა.",
  selCreateIndex: "ინდექსის შექმნა",
  selFilteredByContact: "ნაჩვენებია ერთი კონტაქტის შეთავაზებები.",
  selShowAll: "ყველას ჩვენება",
  selNoRecipient: "სახელის გარეშე",
  contactSelection: "შეთავაზების მომზადება",
  contactVip: "VIP ბმულის შექმნა",

  /* ------------------------------ contacts ------------------------------- */

  contacts: "კონტაქტები",
  contactsLead:
    "შენახული ადამიანები, რომლებთანაც უკვე გაქვთ ურთიერთობა. კონტაქტის შენახვა შეტყობინებას არ აგზავნის.",
  contactsFlowTitle: "როგორ მუშაობს კონტაქტების წიგნი?",
  contactsFlowLeads: "საიტიდან მიღებული მოთხოვნა ჯერ „მოთხოვნებში“ ჩანს. ფორმის ავტორი აქ მხოლოდ ბროკერის მოქმედებით ემატება.",
  contactsFlowManual: "სხვა არხიდან მოსული ადამიანი დაამატეთ ხელით ან ჩასვით სიიდან. წყარო აღწერს ჩანაწერის წარმომავლობას, ენა კი შეტყობინების მომზადებას ეხმარება.",
  contactsFlowOffers: "კლიენტისთვის ბინები აქ შეირჩევა და პერსონალური ბმული WhatsApp-ით ეგზავნება. ელფოსტით გასაგზავნად გამოიყენეთ „დაგზავნა (Email)“.",
  contactsOpenOffers: "შეთავაზების მომზადება",
  contactsEmpty:
    "კონტაქტები ჯერ არ არის. ისინი საიტიდან თავისით არ ჩნდება - ან მოთხოვნიდან ერთი დაჭერით დაამატეთ, ან ხელით.",
  /* The link out of every dead end that mentions the contact book. */
  goToContacts: "კონტაქტებში გადასვლა",
  contactsEmptyFiltered: "ამ ფილტრით კონტაქტი არ მოიძებნა.",

  contactAdd: "დამატება",
  contactAddOne: "ახალი კონტაქტი",
  /*
   * "Paste from a list" named the gesture and not the job, so it explained
   * nothing to the person reading it - paste what, from where? This names
   * what the broker has in hand: a column of numbers copied out of a chat or
   * a spreadsheet, and the intent to add all of them at once.
   */
  contactPasteMany: "სიიდან დამატება",
  contactPasteManyLead:
    "გაქვთ ნომრების ან მისამართების სვეტი მიმოწერიდან, Excel-იდან ან ჩანაწერებიდან? ჩასვით აქ და ყველა ერთად დაემატება.",
  contactEmail: "ელ. ფოსტა",
  /*
   * The hint carries the whole rule, because the alternative is a broker
   * filling in an address they do not have just to get past the form.
   */
  contactIdentityHint:
    "ერთ-ერთი მაინც: ელ. ფოსტა ან ტელეფონი. მხოლოდ ნომერიც საკმარისია.",
  contactPhone: "ტელეფონი (WhatsApp)",
  contactPhoneHint:
    "ქვეყნის კოდით: 995555123456 ან +995 555 12 34 56. აქედან შენდება WhatsApp-ის ბმული.",
  contactPhoneRequiredOnEdit:
    "ამ კონტაქტის ნომრის გასასწორებლად შეიყვანეთ სრული ახალი ნომერი ქვეყნის კოდით.",
  contactBadPhone: "ნომერი არასწორია. ქვეყნის კოდი აკლია?",
  contactPhoneExists: "ეს ნომერი უკვე სიაშია.",
  contactWhatsapp: "WhatsApp-ზე მიწერა",
  contactName: "სახელი",
  contactNameHint: "არასავალდებულო. მისალმებაში ჩაჯდება: „გამარჯობათ, ელვინ,“",
  contactLocale: "ენა",
  contactLocaleNone: "არ ვიცი",
  contactLocaleHint:
    "არასავალდებულო. თუ არ იცით, ცარიელი დატოვეთ - გაგზავნისას ერთხელ გკითხავთ.",
  contactSource: "ჩანაწერის წყარო",
  contactSourceHint: "არხი ან დამატების გზა. ეს თავისთავად გაგზავნის თანხმობას არ ნიშნავს.",
  contactNote: "შენიშვნა",
  contactNoteHint: "რით დაინტერესდა, ბიუჯეტი, რომელი მიმოწერიდან მოვიდა.",
  contactEdit: "რედაქტირება",
  contactEmailLocked:
    "მისამართი არ იცვლება: გამოწერის გაუქმების ბმული ამ ჩანაწერზეა მიბმული. სხვა მისამართი ახალი კონტაქტია.",
  contactSave: "კონტაქტის შენახვა",
  contactDelete: "წაშლა",
  contactUnsub: "ჯგუფური გაგზავნის შეწყვეტა",
  contactUnsubbed: "ჯგუფური გაგზავნა შეწყვეტილია",
  contactDeleteConfirm: "წავშალოთ ეს კონტაქტი?",
  contactUnsubConfirm:
    "შევწყვიტოთ ამ კონტაქტთან ჯგუფური გაგზავნა? ის ელფოსტის და WhatsApp-ის შეთავაზების სიებიდან გამოირიცხება.",
  contactExists: "ეს მისამართი უკვე სიაშია.",
  contactBadEmail: "მისამართი არასწორია.",
  contactSaveFailed: "შენახვა ვერ მოხერხდა. სცადეთ ხელახლა.",
  contactLoadError: "კონტაქტების წაკითხვა ვერ მოხერხდა.",

  pasteLabel: "ჩასვით სია",
  pasteHint:
    "ერთი ადამიანი ხაზზე: ელ. ფოსტა, ნომერი, ან ორივე. სახელი და ენა მძიმით მიუწერეთ. რიგს მნიშვნელობა არ აქვს.",
  pastePlaceholder:
    "+995 555 12 34 56, Elvin\nmurat@gmail.com, +90 532 111 22 33, Murat, tr\nanna@yandex.ru, Anna, ru",
  pasteSource: "ყველა ამ წყაროდან",
  pasteReview: "შემოწმება",
  pasteReady: "დასამატებელი",
  pasteInvalid: "არასწორი",
  pasteDuplicate: "უკვე სიაშია",
  pasteAdd: "დამატება",
  pasteAdded: "დაემატა",

  colEmail: "ელ. ფოსტა",
  /* One column now, because a contact may carry either identity or both. */
  colContact: "ადამიანი და საკონტაქტო გზები",
  colContactName: "სახელი",
  colSource: "წყარო",
  colLastSent: "ბოლო ჯგუფური ელფოსტა",
  contactNoBatchEmail: "არ ფიქსირდება",
  contactNoLanguage: "ენა უცნობია",
  contactNameMissing: "სახელი არ არის მითითებული",
  contactSearch: "მოძებნეთ სახელი, ნომერი, ელ. ფოსტა ან შენიშვნა",
  contactVisibleCount: "ნაჩვენებია {visible} / სულ {total}",
  contactFilters: "ფილტრები",
  contactPhoneCheck: "ნომრის ქვეყნის კოდი გადაამოწმეთ",
  never: "-",

  filterLocale: "ენა",
  filterSource: "ჩანაწერის წყარო",
  filterShowUnsub: "შეწყვეტილების ჩვენება",
  filterReach: "რითი მივწვდებით",
  filterReachEmail: "ელ. ფოსტა",
  filterReachPhone: "ტელეფონი",

  /* ---------------------------- group sending ---------------------------- */

  /*
   * "To a group" was a promise the screen could not keep.
   *
   * With one contact in the book it read as a lie, and even with thirty it
   * described the wrong thing: the choice is not how many people but *where
   * the addressee comes from* - typed in now, or already in the contact book.
   * Named that way it is true at any size, including one.
   */
  modeSingleEmail: "ახალი მისამართი",
  modeSinglePhone: "ახალი ნომერი",
  modeFromContacts: "კონტაქტებიდან",

  /* ------------------------------ whatsapp ------------------------------- */

  /*
   * The channel switch sits above the mode switch because it changes more:
   * the mode decides how many people, the channel decides whether the panel
   * sends anything at all.
   */
  channelEmail: "ელფოსტით",
  channelWhatsapp: "WhatsApp-ით",

  /*
   * The offer screen as a sequence.
   *
   * It used to open with two unlabelled segmented bars stacked on each other
   * and end with a send button below the fields - four controls of equal
   * weight and nothing saying which came first. Numbered, and with the
   * preview as step three, the screen states its own order: choose who,
   * choose what, read it, send it.
   */
  stepWho: "ვის ვუგზავნით",
  stepWhoHint: "ახალი კონტაქტი ჩაწერეთ ან აირჩიეთ კონტაქტების წიგნიდან.",
  stepChannel: "არხი",
  stepAddressee: "ადრესატი",
  stepWhat: "რას ვგზავნით",
  stepWhatHint: "მონაცემები პორტფელიდან ჩაიტვირთება.",
  /* The one sentence that has to land, on both the single and the group tab. */
  waNoSend:
    "პანელი WhatsApp-ში არაფერს აგზავნის. ის ჩატს ხსნის უკვე აკრეფილი ტექსტით - გაგზავნას თავად აჭერთ.",
  waChannelHint: "ჩატი მზა ტექსტით გაიხსნება",
  emailChannelHint: "წერილი სისტემიდან გაიგზავნება",
  waList: "ჩატების სია",
  waListHint:
    "მოძებნეთ კონტაქტი და გახსენით ჩატი. გახსნილი ჩატი ჯერ არ ნიშნავს გაგზავნილ შეტყობინებას.",
  waNobody:
    "ტელეფონიანი კონტაქტი ჯერ არ არის. კონტაქტებში ნომერი დაამატეთ - მხოლოდ ნომერიც საკმარისია.",
  waOpen: "გახსნა",
  waOpenAgain: "ხელახლა",
  waOpenedCount: "გახსნილი",
  waOpenOne: "WhatsApp-ში გახსნა",
  waListFilter: "კონტაქტების სიის ფილტრი",
  waPending: "დარჩენილი",
  waAll: "ყველა",
  waQueueDone: "ყველა ჩატი გახსენით. გახსნილი ჩატი გაგზავნილ მესიჯს არ ნიშნავს; საჭიროების შემთხვევაში გადაამოწმეთ WhatsApp-ში.",
  waSearchContacts: "კონტაქტის ძებნა სახელით ან ნომრით",
  waFixText: "შეასწორეთ ტექსტი",
  waPhone: "ნომერი",
  waPhoneHint: "ქვეყნის კოდით: 995555123456 ან +995 555 12 34 56.",
  waPreview: "მესიჯის ტექსტი",
  waPreviewNote:
    "შაბლონი უკვე შევსებულია პროექტის მონაცემებით. შეგიძლიათ მთლიანად შეცვალოთ თითოეული ენის ტექსტი.",
  waLanguageTabs: "WhatsApp-ის ტექსტის ენა",
  waEditLabel: "ტექსტი ამ ენაზე",
  waEditHint: "შეცვლილი ტექსტი ამ ენაზე ყველა არჩეულ კონტაქტთან გამოიყენება. შეუცვლელი შაბლონი სახელის მიხედვით პირადდება. თითოეული პროექტისა და ბინის ტექსტი ცალ-ცალკე ინახება, სანამ ამ გვერდზე ხართ.",
  waSingleLanguageHint: "ამ ჩანართით ირჩევთ კლიენტის ენასაც.",
  waResetTemplate: "შაბლონის აღდგენა",
  waTextInvalid: "ტექსტი ცარიელია ან 900 სიმბოლოზე გრძელია. შეამოკლეთ, რომ WhatsApp-ის ბმული გაიხსნას.",
  waChars: "სიმბოლო",
  groupPick: "კონტაქტების არჩევა",
  groupSelected: "არჩეული",
  groupNone: "კონტაქტი არ აგირჩევიათ.",
  groupSelectAll: "ყველას მონიშვნა",
  groupClear: "გასუფთავება",
  groupNoLocale: "ენის გარეშე",
  /*
   * Said above the list, not per hidden row. A broker who cannot find
   * somebody they know is in the book needs the reason, and the reason is
   * that this screen sends email.
   */
  groupEmailOnly:
    "აქ მხოლოდ ისინი ჩანან, ვისაც ელ. ფოსტა აქვს - ეს ეკრანი წერილს აგზავნის.",
  groupPhoneOnlyHidden: "მხოლოდ WhatsApp-ით",
  groupNoLocaleAsk: "კონტაქტს ენა არ აქვს მითითებული. რომელ ენაზე გავუგზავნოთ?",
  groupLimit: "ერთ ჯერზე მაქსიმუმ 50 კონტაქტი.",
  groupSend: "გაგზავნა",
  groupSending: "იგზავნება…",
  groupSent: "გაიგზავნა",
  groupSentBody: "წერილი გაეგზავნა",
  groupSkipped: "გამოტოვებულია (გამოწერილი ან წაშლილი)",
  groupPreviewTabs: "პრევიუ თითოეულ ენაზე",
  groupFailed: "გაგზავნა ვერ მოხერხდა. სცადეთ ხელახლა.",
  groupNotConfigured:
    "ჯგუფური გაგზავნა გამორთულია: სერვერზე UNSUBSCRIBE_SECRET არ არის დაყენებული. ამის გარეშე წერილს გამოწერის გაუქმების ბმული ვერ ექნება.",

  /** `{n}` is the number of people. Asked once, before fifty become unrecallable. */
  groupConfirm: "ნამდვილად გსურთ {n} ადამიანს გაგზავნა?",
  groupConfirmNote: "გაგზავნილი წერილის დაბრუნება შეუძლებელია.",
  groupConfirmYes: "დიახ, გააგზავნე",

  quotaToday: "დღეს გაგზავნილი",
  /**
   * `{n}` is what is left. Shown instead of letting the send through.
   *
   * The lead alerts draw on the same hundred a day, so a group send that
   * crossed the line would silently stop the enquiry notifications - which is
   * the failure nobody notices until a client rings to ask why no one called.
   */
  quotaBlocked:
    "დღიური ლიმიტი არ იკმარებს: დარჩენილია {n} წერილი. დაელოდეთ ხვალამდე ან ნაკლები კონტაქტი აირჩიეთ. ლიმიტის ამოწურვა მოთხოვნების შეტყობინებებსაც გააჩერებს.",
  quotaOf: "დან",
  quotaHint:
    "Resend-ის უფასო ლიმიტია დღეში 100 წერილი. მოთხოვნების შეტყობინებებიც იმავე ლიმიტში ჯდება.",
  quotaTight: "დღიური ლიმიტი თითქმის ამოწურულია.",

  /* ------------------------------ projects ------------------------------- */

  projects: "პროექტები",
  projectsLead:
    "პორტფელი, რომელსაც საიტი აჩვენებს. რიგი, ფასი და ბინები აქედან იმართება.",
  projectNew: "ახალი პროექტი",
  projectNewAction: "ახალი პროექტის დამატება",
  projectCreate: "პროექტის შექმნა",
  projectSave: "პროექტის შენახვა",
  projectsEmpty: "პროექტები ჯერ არ არის.",
  siteRefreshed: "საიტზე განახლდა",
  siteRefreshFailed:
    "შენახულია. საიტზე ერთ საათში გამოჩნდება.",


  colName: "პროექტი",
  colLocation: "ლოკაცია",
  colPrice: "ფასიდან",
  colPlans: "ბინები",
  colLanguages: "ენები",
  colUpdated: "განახლდა",
  colActions: "მოქმედება",

  actionEdit: "რედაქტირება",
  actionPreview: "საიტზე ნახვა (ახალი ფანჯარა)",
  actionApartments: "ბინების შეცვლა",
  actionDelete: "პროექტის წაშლა",

  projectIdentity: "იდენტობა",
  projectFacts: "ფაქტები",
  projectContent: "ტექსტები",
  projectPlansHeading: "ბინები და გეგმარებები",
  projectAmenities: "ინფრასტრუქტურა",
  projectGallery: "გალერეა",

  fieldSlug: "ბმულის ბოლო ნაწილი",
  fieldSlugHint: "ჩაწერეთ ლათინურად, მაგალითად: project-name. შექმნის შემდეგ აღარ იცვლება.",
  fieldSlugLocked: "მისამართი უცვლელია, რომ კლიენტებისთვის გაგზავნილმა ბმულებმა იმუშაოს.",
  fieldSlugTaken: "ამ მისამართზე პროექტი უკვე არსებობს.",
  fieldSlugInvalid: "მხოლოდ პატარა ლათინური ასოები, ციფრები და ტირე.",
  fieldOrder: "რიგი ვიტრინაზე",
  fieldOrderHint:
    "მცირე ციფრი მაღლა აყენებს: 10 გამოჩნდება 20-ზე წინ. წერეთ ათეულებით, რომ მერე ორ პროექტს შორის ჩასმა შეძლოთ. ცარიელი = ყველაზე ბოლოს.",
  fieldName: "სახელი",
  fieldNameHint: "ლათინურად ყველა ენაზე - ბრენდის სახელი არ ითარგმნება.",
  fieldDeveloper: "დეველოპერი",
  fieldLocation: "ლოკაცია / ქალაქი",
  fieldLocationHint:
    "ქალაქი, დაბა ან კურორტი - თბილისი, ბათუმი, თელავი, ყაზბეგი, რაც გნებავთ. სიიდან არჩევა ხუთივე ენას ერთად ავსებს. ახალი ლოკაციის დანარჩენი ენები ხელით იწერება - ენა ზემოთ გადართეთ, ან „ტექსტებში“.",
  /** Which language slot the box is writing into right now. */
  fieldLocaleAside: "ენა:",
  fieldLocationExisting: "უკვე გამოყენებული ლოკაციები",
  fieldLocationNew: "ახალი ლოკაცია",
  fieldStatus: "სტატუსი",
  /**
   * Who sees the project. The hints say the consequence rather than name the
   * setting: "not on the site" is what a broker has to know before pressing
   * it, and "unlisted" would mean nothing to them.
   */
  fieldVisibility: "ვინ ხედავს",
  visibilityPublic: "საჯარო",
  visibilityVip: "VIP",
  visibilityPublicHint:
    "ჩანს საიტზე: კატალოგში, მთავარ გვერდზე და ლოკაციის ფილტრში.",
  visibilityVipHint:
    "საიტზე არსად ჩანს. კლიენტი ნახავს მხოლოდ პირადი ლინკით, რომელსაც შერჩევიდან გაუგზავნით.",
  vipBadge: "VIP",
  vipBadgeTitle: "საიტზე არ ჩანს - მხოლოდ პირადი ლინკით",
  fieldFloors: "სართული",
  fieldHandover: "ჩაბარება",
  fieldHandoverDelivered: "ჩაბარებულია",
  fieldHandoverYear: "წელი",
  fieldHandoverQuarter: "კვარტალი",
  fieldPricePerSqm: "კვ.მ ფასი (USD)",
  fieldPricesHidden: "ფასების დამალვა საიტზე",
  fieldPricesHiddenHint: "ფასები შენახული რჩება და გადამრთველის გამორთვის შემდეგ ისევ გამოჩნდება საიტზე.",
  pricesHiddenNote: "საიტზე ფასები დამალულია. ოფისისთვის შენახული თანხები აქ კვლავ ჩანს.",
  fieldPricePerSqmHint:
    "შენობის საბაზრო მაჩვენებელი. არ გამოითვლება ფასი/ფართობიდან.",
  fieldRoi: "ROI",
  fieldRoiHint: "არასავალდებულო. ტექსტი, მაგ. „8-10%“. ცარიელი საიტზე არ ჩანს.",
  fieldMapQuery: "რუკის მისამართი",
  fieldMapQueryHint:
    "კოორდინატები, მისამართი ან Plus Code - ისე, როგორც Google Maps-ში ჩაწერდით. ცარიელი = რუკა უბანს აჩვენებს და გვერდი ამას ღიად წერს.",
  fieldImage: "მთავარი სურათი",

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
    "ენის გადამრთველი მხოლოდ ბინის სახელს ეხება. ფართობი, ფასი, ნახაზი და მახასიათებლები ყველა ენისთვის საერთოა - ერთხელ შეავსეთ და აღარ გაიმეოროთ.",
  /** What this section is, in one line - see the section hint. */
  planSectionHint:
    "ამ შენობაში გასაყიდი ბინის ტიპები: სტუდიო, 2+1, პენტჰაუსი. კლიენტი ფასებს და ფართობებს სწორედ აქედან ხედავს.",
  planRowNeedsArea: "ფართობი შესავსებია - უამისოდ ეს ბინა არ შეინახება.",
  planRowNeedsPrice: "ფასი შესავსებია - უამისოდ ეს ბინა არ შეინახება.",
  planRowNeedsBoth:
    "ფართობი და ფასი შესავსებია - უამისოდ ეს ბინა არ შეინახება.",
  planSoldOut: "გაყიდულია",
  planUnavailable: "ამჟამად თავისუფალი არ არის",
  planSoldOutNote:
    "საიტზე ეს ბინა დარჩება წარწერით „გაყიდულია“, და პროექტის „-დან“ ფასსა და ფართობში აღარ ჩაითვლება.",

  galleryAdd: "სურათების დამატება",
  galleryEmpty: "გალერეა ცარიელია.",
  galleryImage: "სურათი",
  galleryKind: "რა არის სურათზე",
  galleryOrderNote:
    "პირველი სურათი გალერეაში დიდად ჩნდება, დანარჩენი - ბადეში. რიგი ისეა, როგორც აქ.",

  uploadChoose: "ფაილის არჩევა",
  uploadChooseMany: "ფაილების არჩევა",
  uploadReplace: "სურათის შეცვლა",
  uploadHint: "აირჩიე ფაილი ან ჩააგდე აქ · JPG, PNG, WebP, AVIF · დიდი ფაილი თავად მცირდება",
  uploadShrinking: "მცირდება...",
  layoutImagesTitle: "გეგმები ფართის ან ბინის მიხედვით",
  layoutImagesHint: "ატვირთეთ დეველოპერის გეგმები და რენდერები. ფართი ფაილის სახელიდან ივსება („42 კვ.მ.png“ → 42). ბინაზე დაჭერისას საიტი აჩვენებს მისი ნომრის ან ყველაზე ახლო ფართის (±1 მ²) გეგმას; თუ ასეთი არ არის, ტიპის სურათს, „სანიმუშო გეგმის“ მიწერით. ბინის საკუთარ გეგმად ჩაითვლება მხოლოდ ის, რომელსაც აქ ამ ბინის ნომერი აქვს ჩაწერილი; დანარჩენი საიტზე „მსგავსი ფართის ბინის მაგალითად“ ჩანს. ნომრები ჩაწერეთ მხოლოდ მაშინ, თუ დეველოპერის გეგმაზე ან ფასების ფაილში დარწმუნდით, რომ ეს გეგმა სწორედ ამ ბინებისაა.",
  layoutImagesUpload: "გეგმების ატვირთვა (შეიძლება რამდენიმე ერთად)",
  layoutImagesArea: "ფართი, მ²",
  layoutImagesBlock: "ბლოკი (არასავალდ.)",
  layoutImagesNumbers: "ბინის ნომრები (არასავალდ.)",
  layoutImagesMissing: "მიუთითეთ ფართი ან ბინის ნომერი, თორემ ეს გეგმა არცერთ ბინას არ დაუკავშირდება.",
  parkingTitle: "პარკინგი",
  parkingHint: "თუ პროექტი პარკინგის ადგილებსაც ყიდის, ჩაწერეთ: რამდენი ადგილია პროექტში, ერთი ადგილის ფართი და ფასი. საიტზე ცალკე სექციად გამოჩნდება, WhatsApp-ის ღილაკით. ფასი თუ ცარიელია, წერია „მოთხოვნით“. სამივე ცარიელი: სექცია არ ჩანს.",
  parkingSpaces: "ადგილები პროექტში",
  parkingArea: "ერთი ადგილის ფართი, მ²",
  parkingPrice: "ერთი ადგილის ფასი, $",
  uploadShrinkFailed: "ფაილი ვერ შემცირდა. სცადე JPG ან PNG ფორმატით.",
  uploadFailed: "ატვირთვა ვერ მოხერხდა. სცადეთ ხელახლა.",
  uploadNetwork: "ქსელთან კავშირი გაწყდა ატვირთვის დროს.",
  uploadNoAccess: "ამ ექაუნთს ატვირთვის უფლება არ აქვს.",
  uploadNoSession: "სესია ამოიწურა. გამოდი და თავიდან შედი.",
  uploadNotConfigured:
    "Cloudinary არაკონფიგურირებულია - გარემოს ცვლადები აკლია.",

  amenityOrderNote: "გვერდზე ამ რიგით გამოჩნდება:",
  amenityNone: "ჯერ არჩეული არ არის.",

  derivedHeading: "გამოითვლება ავტომატურად",
  /** Shown in a derived cell with nothing to derive from yet. */
  derivedEmpty: "ჯერ არ არის",
  derivedFromPlans: "ბინებიდან",
  derivedPrice: "საწყისი ფასი",
  derivedMinArea: "მინ. ფართობი",
  derivedTypes: "ბინები",

  remove: "წაშლა",
  deleteProject: "პროექტის წაშლა",
  deleteConfirm: "წაიშალოს სამუდამოდ? დაბრუნება ვერ მოხერხდება.",
  deleteYes: "დიახ, წაიშალოს",
  cancel: "გაუქმება",
  back: "პროექტების სიაში",

  publishable: "გამოსაქვეყნებლად მზადაა",
  notPublishable: "შესავსებია",

  /* ------------------------------ checklist ------------------------------ */

  /**
   * The list of what is still open.
   *
   * It is a checklist, not an error report, and every word here works to say
   * so - because it greeted the first real project as thirteen red bullets on
   * an empty form and read as though something had already gone wrong.
   */
  checklistHeading: "გამოსაქვეყნებლად შესავსებია",
  checklistNote:
    "შენახვა ახლაც შეგიძლიათ - ნახევრად დაწყებული პროექტიც ინახება. ეს სია მხოლოდ იმას ეხება, როდის გამოჩნდება პროექტი საიტზე.",
  checklistShow: "ნახვა",
  sectionsNav: "ფორმის სექციები",
  expandAll: "ყველას გახსნა",
  collapseAll: "ყველას დაკეცვა",
  checklistHide: "დამალვა",
  /** The collapsed line on a form nobody has typed into yet. */
  checklistCount: (n: number) => `${n} ველი შესავსებია გამოსაქვეყნებლად`,
  projectLoadError: "პროექტის წაკითხვა ვერ მოხერხდა.",
  vipMediaRequired: "VIP პროექტის ყველა ფოტო დაცული უნდა იყოს. აირჩიე VIP და ფოტოები თავიდან ატვირთე.",
  publicMediaRequired: "საჯარო პროექტს დახურული ფოტო აქვს. შეცვალე ფოტო ან პროექტი VIP-ად დატოვე.",
  projectNotFound: "ასეთი პროექტი არ არსებობს.",
  projectSaveError: "შენახვა ვერ მოხერხდა. სცადეთ ხელახლა.",
  projectDeleteError: "წაშლა ვერ მოხერხდა.",

  /* ------------------------------ languages ------------------------------ */

  languages: "ენები",

  /* ----------------------------- translation ----------------------------- */

  translateAction: "დანარჩენ ენებზე თარგმნა",
  translateBusy: "ითარგმნება...",
  /**
   * Said every time, and deliberately not softened.
   *
   * The service is good enough to be believed and not good enough to be
   * trusted: on this project's own copy it merged two sentences and changed
   * what one of them claimed about the building. A broker who reads this once
   * and skips it afterwards is the failure mode, so it names the kind of
   * mistake rather than saying "please check".
   */
  translateWarning:
    "ავტომატური თარგმანია - წაიკითხეთ შენახვამდე. ამ სერვისს სპეციფიკური ტერმინები ხშირად ეშლება და წინადადებებს ერთმანეთში ურევს.",
  translateDone: (filled: number) => `შეივსო ${filled} ველი`,
  translateSomeFailed: (failed: number) => `${failed} ვერ ითარგმნა - ხელით შეავსეთ`,
  translateNothing: "ჯერ არაფერია დასათარგმნი - შეავსეთ მიმდინარე ენა.",
  translateAlreadyFull: "ყველა ენა უკვე შევსებულია.",
  translateFailed: "თარგმნა ვერ მოხერხდა. სცადეთ ხელახლა.",
  /** On the button, so it is known before it is pressed. */
  translateOnlyEmpty: "მხოლოდ ცარიელ ველებს ავსებს - დაწერილს არ შეეხება.",
  translatePlans: "ბინების სახელების თარგმნა",
  localeRequired: "სავალდებულო",
  localeOptional: "არასავალდებულო",
  /** What actually happens to an empty language, said once and plainly. */
  localeFallbackNote:
    "სავალდებულოა მხოლოდ ქართული (KA). დანარჩენი ოთხი არასავალდებულოა და ივსება ავტომატური თარგმანით. ცარიელი ველი საიტზე ქართულით შეივსება (KA → EN → AZ).",
} as const;

/* ------------------------------- statuses -------------------------------- */

/**
 * The pipeline, with a colour per stage.
 *
 * The hues are the brief's: `new` blue, `contacted` violet, `won` green,
 * `lost` red, and `meeting` amber between the second and the fourth. What
 * matters is that no two adjacent stages share a hue - a broker scanning
 * forty rows reads the colour before the word, so two greens a stage apart
 * (which is what this used to be) is a column that cannot be skimmed.
 *
 * Only the tone name lives here. The class strings are in `./ui`, so the
 * badge in a row, the dot in a filter and the option in the status menu
 * cannot drift apart.
 */
export const STATUS_META: Record<LeadStatus, { label: string; tone: Tone }> = {
  new: { label: "ახალი", tone: "info" },
  contacted: { label: "დავუკავშირდით", tone: "purple" },
  meeting: { label: "შეხვედრა", tone: "amber" },
  won: { label: "გარიგება", tone: "positive" },
  lost: { label: "დაიკარგა", tone: "danger" },
};

/** A building under construction is amber; a delivered one is settled green. */
export const PROJECT_STATUS_TONE: Record<ProjectStatus, Tone> = {
  construction: "amber",
  completed: "positive",
};

/* -------------------------------- fields --------------------------------- */

/**
 * Where a contact's address came from.
 *
 * Read as a consent record rather than as analytics: a year from now, "did
 * this person actually ask us to write to them?" is answered by this column
 * and the note beside it.
 */
export const CONTACT_SOURCE_LABELS: Record<ContactSource, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  whatsapp: "WhatsApp",
  site_form: "საიტის ფორმა",
  manual: "ხელით",
  import: "სიიდან ჩასმული",
};

export function contactSourceLabel(source: string) {
  return CONTACT_SOURCE_LABELS[source as ContactSource] ?? source;
}

export const CHANNEL_LABELS: Record<LeadChannel, string> = {
  whatsapp: "WhatsApp",
  call: "ზარი",
  email: "Email",
  // The only channel where the visitor is waiting to be called back rather
  // than having already opened a conversation themselves.
  form: "ფორმა",
  navigation: "გადასვლა",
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
  // A client answering a selection the office sent them - see lib/leads.ts.
  selection: "პერსონალური შეთავაზება",
  // The VIP page's form. "Paid" is the one to act on today: check the
  // transfer, then send the personal link from /admin/vip.
  vip_request: "VIP: წვდომის მოთხოვნა",
  vip_paid: "VIP: ამბობს, რომ გადაიხადა",
  // A specific apartment picked on the availability board: the unit column
  // names its number, so the answer is about one door, not a layout.
  availability: "ბინების შახმატი",
  links: "ბმულების გვერდი",
};

/** `channel` is validated at the endpoint, but an old row could predate it. */
export function channelLabel(channel: string) {
  return CHANNEL_LABELS[channel as LeadChannel] ?? channel;
}

export function placementLabel(placement: string) {
  return PLACEMENT_LABELS[placement as LeadPlacement] ?? placement;
}

/*
 * A form visitor's own answers (lib/leads.ts), as the office reads them - in
 * the table, the new-lead email and the spreadsheet alike, so one lead never
 * reads as two. Not the site's labels resolved into Georgian: those are
 * written to be tapped by a visitor ("საცხოვრებლად"), these to be scanned in
 * a column.
 */

export const PREFERRED_CHANNEL_LABELS: Record<LeadPreferredChannel, string> = {
  call: "ზარი",
  whatsapp: "WhatsApp",
  viber: "Viber",
  telegram: "Telegram",
};

export const PURPOSE_LABELS: Record<LeadPurpose, string> = {
  residence: "საცხოვრებლად",
  investment: "ინვესტიცია",
};

export const BUDGET_LABELS: Record<LeadBudget, string> = {
  under_100k: "$100K-მდე",
  "100k_250k": "$100K-250K",
  "250k_1m": "$250K-1M",
  "1m_5m": "$1M-5M",
  over_5m: "$5M+",
};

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

/**
 * "2 საათის წინ" - for a moment the broker wants to act on while it is warm.
 *
 * Relative rather than a timestamp, because the question it answers is "is
 * this recent enough to call now?". Past a month it stops helping and hands
 * over to `formatWhen`.
 */
export function formatAgo(date: Date, now = Date.now()) {
  const seconds = Math.round((date.getTime() - now) / 1000);
  const format = new Intl.RelativeTimeFormat("ka", { numeric: "auto" });
  if (Math.abs(seconds) < 60) return format.format(0, "second");
  if (Math.abs(seconds) < 3600) return format.format(Math.round(seconds / 60), "minute");
  if (Math.abs(seconds) < 86_400) return format.format(Math.round(seconds / 3600), "hour");
  if (Math.abs(seconds) < 30 * 86_400) return format.format(Math.round(seconds / 86_400), "day");
  return formatWhen(date);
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

/**
 * The page editor (`page-editor.tsx`), shared by every page the office
 * edits - VIP, Why Georgia, About. What each page's fields are called lives
 * with that page's own copy.
 */
export const pageUi = {
  pageNote:
    "ქართული სავალდებულოა, დანარჩენი ენები არა: ცარიელი ენის ადგილას საიტი სხვა ენის ტექსტს აჩვენებს (ბოლოს ქართულს). „თარგმნა“ ცარიელ ენებს ავტომატურად ავსებს - შეამოწმეთ შენახვამდე.",
  pageDefault: "ეს ტექსტი ჯერ არ შენახულა: საიტზე ნაგულისხმევი ტექსტი ჩანს. შენახვის შემდეგ საიტი ამ ფორმას აჩვენებს.",
  pageSaved: (when: string) => `ბოლოს შენახულია: ${when}`,
  unsaved: "შეუნახავი ცვლილებებია.",
  itemTitle: "სათაური",
  itemBody: "ტექსტი",
  addItem: "პუნქტის დამატება",
  removeItem: "წაშლა",
  moveUp: "ზემოთ",
  moveDown: "ქვემოთ",
  save: "გვერდის შენახვა",
  saving: "ინახება…",
  savedLive: "შენახულია. საიტი განახლდა.",
  savedDelayed: "შენახულია. საიტი ერთ საათში განახლდება.",
  resetLive: "ნაგულისხმევი ტექსტი აღდგენილია. საიტი განახლდა.",
  resetDelayed: "ნაგულისხმევი ტექსტი აღდგენილია. საიტი ერთ საათში განახლდება.",
  missingSource: "ქართული ტექსტი აკლია ყველა სათაურს და ყველა პუნქტის სათაურს. შეავსეთ და სცადეთ ხელახლა.",
  reset: "ნაგულისხმევ ტექსტზე დაბრუნება",
  resetConfirm: "შენახული ტექსტი წაიშლება და საიტი ნაგულისხმევ ტექსტს აჩვენებს. გავაგრძელო?",
  saveFailed: "ვერ შეინახა. შეამოწმეთ, შესული ხართ თუ არა ადმინის ანგარიშით, და სცადეთ ხელახლა.",
} as const;

/**
 * The VIP screen, /admin/vip (2026-09-27): members' links, the page's words
 * and the bank-details PDF. Its own object rather than more keys on `ui`,
 * because the three tabs are one feature and read better together.
 */
export const vipUi = {
  title: "VIP",
  flowTitle: "VIP პროცესის გაგრძელება",
  flowLead: "მოთხოვნიდან პირად ბმულამდე. ყოველი ნაბიჯი თქვენი გადაწყვეტილებით სრულდება.",
  flowBack: "მოთხოვნებთან დაბრუნება",
  flowMissing: "VIP მოთხოვნა ვერ მოიძებნა. დაბრუნდით მოთხოვნების სიაში და სცადეთ თავიდან.",
  flowLoadFailed: "მოთხოვნის ჩატვირთვა ვერ მოხერხდა. სცადეთ გვერდის განახლება.",
  flowNotVip: "ეს ჩანაწერი VIP მოთხოვნა არ არის.",
  flowRequest: "მომხმარებელმა VIP წვდომა მოითხოვა. დაუკავშირდით, აუხსენით პირობები და მხოლოდ შეთანხმების შემდეგ გადადით შემდეგ ნაბიჯზე.",
  flowPaid: "მომხმარებელმა მონიშნა, რომ გადაიხადა. ეს გადახდის დადასტურება არ არის. ბმულის გაცემამდე გადაამოწმეთ თანხის ჩარიცხვა.",
  flowStepRequest: "1. მოთხოვნის გადამოწმება",
  flowStepContact: "2. კლიენტის ჩანაწერი",
  flowStepLink: "3. პირადი ბმული",
  flowContactFound: "კონტაქტი ნაპოვნია",
  flowContactVerify: "შეამოწმეთ, რომ მონაცემები სწორ ადამიანს ეკუთვნის.",
  flowContactMissing: "კლიენტი ჯერ კონტაქტებში არ არის. დაამატეთ, რათა პირადი ბმული მის ჩანაწერს დაუკავშირდეს.",
  flowContactInvalid: "ამ მოთხოვნაში ვალიდური საერთაშორისო ნომერი ან ელ. ფოსტა არ არის. კონტაქტებში შექმენით ჩანაწერი სწორი მონაცემებით და VIP ბმულის შექმნა იქიდან დაიწყეთ.",
  flowContactConflict: "ამ მონაცემებით რამდენიმე კონტაქტი მოიძებნა. ჯერ კონტაქტებში გადაამოწმეთ ჩანაწერები, რათა ბმული არასწორ ადამიანს არ მიენიჭოს.",
  flowContactFailed: "კონტაქტის მოძიება ან დამატება ვერ მოხერხდა. სცადეთ თავიდან.",
  flowRetry: "ხელახლა შემოწმება",
  flowContactRequired: "ჯერ გადაამოწმეთ კლიენტის ჩანაწერი მეორე ნაბიჯში.",
  flowContactNotFound: "კონტაქტი ვერ მოიძებნა. დაბრუნდით კონტაქტების სიაში და სცადეთ თავიდან.",
  flowAddContact: "კონტაქტებში დამატება",
  flowContacts: "კონტაქტების გახსნა",
  flowMakeLink: "ბმულის შექმნაზე გადასვლა",
  flowLinkHint: "შემდეგ ეკრანზე აირჩიეთ ენა, შექმენით ბმული და მხოლოდ შემოწმების შემდეგ გაუგზავნეთ კლიენტს. ბმული ავტომატურად არ იგზავნება.",
  flowExistingLink: "ამ კლიენტს უკვე აქვს აქტიური VIP ბმული. ახალი ბმული საჭირო არ არის.",
  flowSeveralLinks: "ამ კლიენტს რამდენიმე აქტიური ბმული აქვს. გადაამოწმეთ ისინი VIP ბმულების სიაში.",
  flowLinkLoadFailed: "არსებული ბმულების შემოწმება ვერ მოხერხდა. ახალი ბმული არ შექმნათ, სანამ ამას არ გადაამოწმებთ.",
  flowManageLinks: "ბმულების მართვა",
  flowStatus: "მოთხოვნის სტატუსი",
  flowStatusFailed: "სტატუსი ვერ განახლდა. სცადეთ თავიდან.",
  flowName: "სახელი",
  flowPhone: "ტელეფონი",
  flowEmail: "ელ. ფოსტა",
  flowMessage: "შეტყობინება",
  flowChannel: "სასურველი საკონტაქტო არხი",
  lead: "წევრების პერსონალური ბმულები, VIP გვერდის ტექსტი და საბანკო რეკვიზიტები. ფასი და პირობები საიტზე არ იწერება: მათ ზარზე ათანხმებთ.",
  tabLinks: "ბმულები",
  tabPage: "გვერდის ტექსტი",
  tabBank: "რეკვიზიტები (PDF)",
  openPublic: "VIP გვერდის ნახვა",

  /* links */
  newLink: "ახალი ბმული",
  newLinkHint:
    "ბმული ხსნის მთელ VIP კოლექციას ისე, როგორც დღეს არის. პროექტი, რომელსაც მოგვიანებით VIP-ად მონიშნავთ, ყველა წევრს ავტომატურად გამოუჩნდება.",
  recipient: "სახელი მისალმებისთვის",
  recipientHint: "გვერდზე ასე მიესალმება: „{name}, თქვენი VIP კოლექცია“. შეიძლება ცარიელი დარჩეს.",
  language: "ბმულის ენა",
  languagePick: "აირჩიეთ ენა",
  languageRequired: "აირჩიეთ ენა: ბმული ამ ენაზე გაიხსნება და მოგვიანებით ვერ შეიცვლება.",
  fromContact: (name: string) => `კონტაქტიდან: ${name}`,
  create: "ბმულის შექმნა",
  created: "ბმული შეიქმნა. გაუგზავნეთ წევრს:",
  copy: "კოპირება",
  copied: "დაკოპირდა",
  whatsapp: "WhatsApp-ით გაგზავნა",
  open: "გახსნა",
  revoke: "გაუქმება",
  revokeConfirm: "ბმული სამუდამოდ გაუქმდება და წევრი კოლექციას ვეღარ ნახავს. გავაგრძელო?",
  revoked: "გაუქმებული",
  active: "აქტიური",
  notOpened: "ჯერ არ გაუხსნია",
  views: (count: number) => `ნახვა: ${count}`,
  empty: "ჯერ არც ერთი ბმული არ შექმნილა.",
  colName: "წევრი",
  colLanguage: "ენა",
  colCreated: "შეიქმნა",
  colViews: "ნახვები",
  colStatus: "სტატუსი",
  noName: "სახელის გარეშე",

  /* page text */
  fieldEyebrow: "ზედა წარწერა",
  fieldTitle: "მთავარი სათაური",
  fieldLead: "შესავალი აბზაცი",
  fieldBenefits: "რას იღებს წევრი",
  fieldCollectionTitle: "კოლექციის სათაური",
  fieldCollectionLead: "კოლექციის ტექსტი (ბლარული ბარათების ზემოთ)",
  fieldAccessTitle: "„როგორ გავხდე წევრი“ - სათაური",
  fieldAccessLead: "„როგორ გავხდე წევრი“ - ტექსტი",
  fieldSteps: "ნაბიჯები",
  saveFailed: "ვერ შეინახა. შეამოწმეთ, შესული ხართ თუ არა ადმინის ანგარიშით, და სცადეთ ხელახლა.",

  /* bank details */
  bankNone: "რეკვიზიტები ჯერ არ არის ატვირთული. სანამ არ ატვირთავთ, ჩამოტვირთვის ღილაკი საიტზე არ ჩანს.",
  bankCurrent: (name: string, size: string) => `ატვირთულია: ${name} (${size})`,
  bankHint: "მხოლოდ PDF, მაქსიმუმ 700 KB. იგივე ფაილი გამოიყენება VIP-ისთვისაც და ტურის პაკეტებისთვისაც.",
  bankUpload: "PDF-ის ატვირთვა",
  bankReplace: "ფაილის ჩანაცვლება",
  bankDownload: "ჩამოტვირთვა",
  bankDelete: "წაშლა",
  bankDeleteConfirm: "ფაილი წაიშლება და ჩამოტვირთვის ღილაკი საიტიდან გაქრება. გავაგრძელო?",
  bankUploading: "იტვირთება…",
  bankUploaded: "ატვირთულია. საიტი განახლდა.",
  bankErrors: {
    empty: "ფაილი ცარიელია.",
    tooLarge: "ფაილი 700 KB-ზე დიდია. შეამცირეთ (მაგ. ხელახლა შეინახეთ PDF-ად დაბალი ხარისხით) და სცადეთ ხელახლა.",
    notPdf: "ეს PDF არ არის. ატვირთეთ .pdf ფაილი.",
  },
} as const;

/** /admin/tour - the tour packages (2026-09-27). */
export const tourUi = {
  title: "ტურის პაკეტები",
  lead: "პაკეტები /tour გვერდზე ჩანს, თუ აქტიურია. თუ აქტიური პაკეტი არ არის, გვერდი ისე მუშაობს, როგორც აქამდე. გადახდა ოფლაინ, იმავე რეკვიზიტების PDF-ით, რომელიც VIP განყოფილებაში იტვირთება.",
  add: "ახალი პაკეტი",
  empty: "ჯერ არც ერთი პაკეტი არ არის.",
  edit: "რედაქტირება",
  remove: "წაშლა",
  removeConfirm: "პაკეტი სამუდამოდ წაიშლება. ძველ მოთხოვნებში მისი სახელი დარჩება. გავაგრძელო?",
  moveUp: "ზემოთ",
  moveDown: "ქვემოთ",
  active: "აქტიური",
  hidden: "დამალული",
  onRequest: "ფასი მოთხოვნით",
  days: (n: number) => `${n} დღე`,
  fieldName: "სახელი",
  fieldSummary: "მოკლე აღწერა (ერთი წინადადება)",
  fieldIncludes: "რა შედის",
  fieldInclude: "პუნქტი",
  addInclude: "პუნქტის დამატება",
  fieldDays: "დღეების რაოდენობა",
  fieldPrice: "ფასი, USD",
  fieldPriceHint: "ცარიელი = „ფასი მოთხოვნით“.",
  fieldActive: "ჩანს საიტზე",
  save: "პაკეტის შენახვა",
  cancel: "გაუქმება",
  saved: "შენახულია. საიტი განახლდა.",
  savedDelayed: "შენახულია. საიტი ერთ საათში განახლდება.",
  invalid: "შეავსეთ სახელი ქართულად და დღეების რაოდენობა (1-60). ფასი, თუ მიუთითეთ, დადებითი რიცხვი უნდა იყოს.",
  failed: "ვერ შეინახა. შეამოწმეთ, შესული ხართ თუ არა ადმინის ანგარიშით.",
} as const;

/** /admin/brokers (2026-09-27). */
export const brokersUi = {
  title: "ბროკერები",
  lead: "ბროკერები ჩანს პროექტის გვერდზე (მიბმულები ან ყველა) და „დამირეკეთ“ ფორმაში: კლიენტს შეუძლია აირჩიოს, ვინ დაუკავშირდეს. ტელეფონი და მეილი ოფისისაა: ყველა მოთხოვნა ისევ აქ შემოდის.",
  add: "ახალი ბროკერი",
  empty: "ჯერ არც ერთი ბროკერი არ არის. სანამ არ დაამატებთ, ფორმა არჩევანს არ სთავაზობს.",
  edit: "რედაქტირება",
  remove: "წაშლა",
  removeConfirm: "ბროკერი სამუდამოდ წაიშლება. ძველ მოთხოვნებში მისი სახელი დარჩება. გავაგრძელო?",
  moveUp: "ზემოთ",
  moveDown: "ქვემოთ",
  active: "აქტიური",
  hidden: "დამალული",
  photo: "ფოტო",
  fieldName: "სახელი და გვარი",
  fieldNameHint: "თითო ენაზე ისე, როგორც იმ ანბანით იწერება (Giorgi, Георгий). ცარიელი ენის ადგილას სხვა ენის სახელი ჩანს. სახელები ავტომატურად არ ითარგმნება.",
  fieldRole: "თანამდებობა",
  fieldLanguages: "ენები, რომლებზეც ლაპარაკობს",
  fieldProjects: "პროექტები",
  allProjects: "ყველა პროექტი",
  fieldActive: "ჩანს საიტზე",
  save: "ბროკერის შენახვა",
  cancel: "გაუქმება",
  saved: "შენახულია. საიტი განახლდა.",
  savedDelayed: "შენახულია. საიტი ერთ საათში განახლდება.",
  invalid: "შეავსეთ სახელი ქართულად.",
  failed: "ვერ შეინახა. შეამოწმეთ, შესული ხართ თუ არა ადმინის ანგარიშით.",
  coversAll: "ყველა პროექტი",
  covers: (n: number) => `პროექტები: ${n}`,
} as const;

/** The phone hub for the site-content screens, /admin/content. */
export const contentUi = {
  title: "საიტის შიგთავსი",
  lead: "ის, რაც საიტზე ჩანს და ბიზნესის გადაწყვეტილებაა: ტურის პაკეტები, ბროკერები, პარტნიორები, გვერდების ტექსტი.",
  nav: "შიგთავსი",
} as const;

/** /admin/partners (2026-09-27). */
export const partnersUi = {
  title: "პარტნიორები",
  lead: "კომპანიები, რომლებიც დეველოპერები არ არიან: ტურის ოპერატორი, იურიდიული ფირმა, ბანკი. ჩანს მთავარ გვერდზე ცალკე ზოლად (ცარიელი ზოლი იმალება); „ტურის“ ტიპის პარტნიორები /tour გვერდზეც. დეველოპერების ზოლი ისევ პორტფელიდან იწყობა.",
  add: "ახალი პარტნიორი",
  empty: "ჯერ არც ერთი პარტნიორი არ არის. სანამ არ დაამატებთ, ზოლი საიტზე არ ჩანს.",
  edit: "რედაქტირება",
  remove: "წაშლა",
  removeConfirm: "პარტნიორი სამუდამოდ წაიშლება. გავაგრძელო?",
  moveUp: "ზემოთ",
  moveDown: "ქვემოთ",
  active: "აქტიური",
  hidden: "დამალული",
  logo: "ლოგო",
  logoHint:
    "გამჭვირვალე ან ღია ფონზე, მუქი ნიშნით: საიტზე ნაცრისფრად ჩანს, ამიტომ თეთრი ლოგო არ გამოჩნდება. ლოგოს გარეშე სახელი ტექსტად ჩანს.",
  fieldName: "სახელი (როგორც კომპანია წერს)",
  fieldUrl: "ვებგვერდი",
  fieldUrlHint: "https:// -ით. ცარიელი = ბმულის გარეშე.",
  fieldType: "ტიპი",
  fieldActive: "ჩანს საიტზე",
  save: "პარტნიორის შენახვა",
  cancel: "გაუქმება",
  saved: "შენახულია. საიტი განახლდა.",
  savedDelayed: "შენახულია. საიტი ერთ საათში განახლდება.",
  invalid: "შეავსეთ სახელი. ვებგვერდი, თუ მიუთითეთ, https://-ით უნდა იწყებოდეს.",
  failed: "ვერ შეინახა. შეამოწმეთ, შესული ხართ თუ არა ადმინის ანგარიშით.",
  types: {
    tour: "ტური",
    legal: "იურიდიული",
    finance: "ფინანსები / ბანკი",
    management: "ქონების მართვა",
    other: "სხვა",
  },
} as const;

/**
 * /admin/pages (2026-09-27): the pages whose words are the office's -
 * the home page (2026-09-29), Why Georgia, About. VIP's page text stays on
 * the VIP screen, beside the links and the bank sheet it is sold with.
 */
export const pagesUi = {
  title: "გვერდები",
  lead: "საიტის გვერდების ტექსტი და ფოტოები, ხუთ ენაზე. ღილაკები და ფორმის ველები აქ არ იცვლება.",
  tabWhyGeorgia: "რატომ საქართველო",
  tabAbout: "ჩვენ შესახებ",
  openPublic: "გვერდის ნახვა",

  top: "გვერდის თავი",
  eyebrow: "ზედა წარწერა",
  fieldTitle: "მთავარი სათაური",
  fieldLead: "შესავალი აბზაცი",
  facts: "ციფრები",
  factsHint:
    "მხოლოდ ციფრი, რომელიც წყაროთი დასტურდება. სათაურში ციფრი (მაგ. 12%), ტექსტში რას ზომავს. სანამ სია ცარიელია, ეს ბლოკი საიტზე არ ჩანს.",
  factValue: "ციფრი",
  factLabel: "რას ზომავს",
  places: { georgia: "საქართველო", tbilisi: "თბილისი", batumi: "ბათუმი" },
  placeTitle: "სათაური",
  placeBody: "ტექსტი",
  placePoints: "პუნქტები",
  placeImage: "ფოტო",
  placeImageHint:
    "ცარიელი: დროებითი ფოტო (Unsplash). ატვირთეთ საკუთარი: ჰორიზონტალური, მინიმუმ 1600px სიგანით.",

  who: "ვინ ვართ",
  whoTitle: "სათაური",
  whoBody: "ტექსტი",
  whoImage: "ოფისის ან გუნდის ფოტო",
  whoImageHint: "არასავალდებულო. სანამ არ ატვირთავთ, ტექსტი ფოტოს გარეშე ჩანს: მის ადგილას სტოკური ფოტო არ დგება.",
  principles: "პრინციპები",
  principlesTitle: "სათაური",
  principlesList: "პრინციპები",
  steps: "როგორ ვმუშაობთ",
  stepsTitle: "სათაური",
  stepsList: "ნაბიჯები",

  tabHome: "მთავარი გვერდი",
  hero: "პირველი ეკრანი",
  heroHint: "ის, რასაც ვიზიტორი საიტზე შესვლისთანავე ხედავს. ძებნის ბარათი და ღილაკები აქ არ იცვლება.",
  heroSubtitle: "ქვესათაური",
  heroImage: "ფოტო ვიდეოს ნაცვლად",
  heroImageHint:
    "არასავალდებულო. სანამ ცარიელია, ფონზე ვიდეო ჩანს. ატვირთული ფოტო ვიდეოს ჩაანაცვლებს: ჰორიზონტალური, მინიმუმ 1920px სიგანით, და ისეთი, რომ თეთრი ტექსტი ზედ კარგად იკითხებოდეს. წაშლით ვიდეო ბრუნდება.",
  stats: "ციფრები",
  statsHint: "პირველი ეკრანის ქვეშ, ერთ ზოლად. მაქსიმუმ 4. ყველას წაშლით ზოლი საიტზე აღარ ჩანს.",
  statValue: "ციფრი (მაგ. 0% ან 150+)",
  statLabel: "რას ნიშნავს",
  showcase: "პროექტების ბლოკი",
  showcaseHint: "სათაური პროექტების ბარათების თავზე. თავად პროექტები „პროექტებში“ იცვლება.",
  why: "რატომ ჩვენ",
  whyHint: "ეს ბლოკი ტურის გვერდზეც ჩანს: აქ შეცვლილი იქაც შეიცვლება.",
  advantages: "უპირატესობები",
  faq: "ხშირი კითხვები",
  faqHint:
    "ტურის გვერდზეც ჩანს. თუ კითხვების რაოდენობას ცვლით, სათაურიც შეამოწმეთ: მასში შეიძლება რაოდენობა ეწეროს.",
  faqList: "კითხვები",
  faqQuestion: "კითხვა",
  faqAnswer: "პასუხი",
  contact: "კონტაქტის ბლოკი",
  contactHint:
    "გვერდის ბოლოს, WhatsApp-ის ღილაკის თავზე. ჩანს აგრეთვე „ჩვენ შესახებ“ და „რატომ საქართველო“ გვერდებზე. ტელეფონის ნომერი „პარამეტრებში“ იცვლება.",
} as const;

/**
 * The availability board on the project screen (2026-09-27): template out,
 * spreadsheet in for bulk updates, every bad row named before saving. See
 * lib/availability.ts.
 */
export const availabilityUi = {
  bulkTitle: "ბევრი ბინის ერთად განახლება Excel-ით",
  firstUploadTitle: "პირველი ბინების ატვირთვა Excel-ით",
  removedWarning: (count: number) => `ახალ ფაილში ${count} არსებული ბინა აღარ არის. შენახვის შემდეგ ისინი საიტიდან გაქრება. გადაამოწმეთ, ფაილში შეცდომით ხომ არ გამოგრჩათ.`,
  confirmRemoved: "გადავამოწმე დაკარგული ბინები და ვადასტურებ მათ საიტიდან მოცილებას.",
  conflict: "ამ შახმატის მონაცემები სხვამ შეცვალა. სია განახლდა; შეამოწმეთ ფაილი და ხელახლა ატვირთეთ.",
  title: "ბინების შახმატი",
  hint: "ყოველი ბინა ცალკე, სტატუსით და ფასით, პროექტის გვერდზე. არასავალდებულოა.",
  purpose:
    "ვიზიტორი ხედავს, რომელი ბინა დარჩა, რომელ სართულზე და რა ღირს, და WhatsApp-ით ზუსტად ამ ბინაზე წერს. სანამ ფაილს არ ატვირთავთ, პროექტის გვერდი ისეა, როგორც ახლა. ყველაზე მეტად სჭირდება დიდ კორპუსებს, რომლებზეც დეველოპერის ბინების სია გაქვთ.",
  previewTitle: "როგორ გამოიყურება საიტზე",
  previewAlt: "ბინების შახმატი პროექტის გვერდზე: სართულები, ბინები სტატუსის ფერით და არჩეული ბინის ბარათი",
  previewCaption: "მაგალითი, ნიმუშის მონაცემებით: ვიზიტორმა ბინა 1303 აირჩია.",
  stepsTitle: "სამი ნაბიჯი",
  steps: [
    "ჩამოტვირთეთ შაბლონი (ღილაკი ქვემოთ).",
    "Excel-ში შეავსეთ ფურცელი „ბინები“: ერთი სტრიქონი, ერთი ბინა. ქვედა ჩანართებში არის „ინსტრუქცია“ და „მაგალითი“.",
    "ატვირთეთ ფაილი. თუ რამე არასწორია, პანელი სტრიქონს და სვეტს მოგინიშნავთ და არაფერს შეინახავს.",
  ],
  download: "შაბლონის ჩამოტვირთვა",
  downloadCurrent: "მიმდინარე შახმატის ჩამოტვირთვა (.xlsx)",
  upload: "Excel-ის ატვირთვა",
  reading: "იკითხება…",
  current: (file: string, count: number, when: string) =>
    `${count} ბინა · ბოლო განახლება ${when} · საწყისი ფაილი: ${file || "უცნობია"}`,
  none: "შახმატი ჯერ არ არის ატვირთული.",
  remove: "შახმატის წაშლა",
  removeConfirm: "შახმატი წაიშლება და პროექტის გვერდი დაბრუნდება, როგორც იყო. გავაგრძელო?",
  openPublic: "საიტზე ნახვა",

  checked: (count: number) => `ფაილი შემოწმდა: ${count} ბინა, შეცდომა არ არის.`,
  counts: (available: number, reserved: number, sold: number, unavailable: number) =>
    `თავისუფალი ${available} · დაჯავშნილი ${reserved} · გაყიდული ${sold} · მიუწვდომელი ${unavailable}`,
  floors: (min: number, max: number) => `სართულები ${min}-დან ${max}-მდე`,
  blocks: (list: string) => `ბლოკები: ${list}`,
  unmatched: (list: string) =>
    `ეს გეგმარებები პროექტის გეგმარებებში ვერ მოიძებნა, და საიტზე ტექსტად ჩანს, ნახაზის გარეშე: ${list}. თუ შეცდომაა, სახელი გაასწორეთ ფაილში ან პროექტის გეგმარებებში.`,
  save: "შენახვა და გამოქვეყნება",
  cancel: "გაუქმება",
  saved: "შენახულია. საიტი განახლდა.",
  savedDelayed: "შენახულია. საიტი ერთ საათში განახლდება.",
  failed: "ვერ შეინახა. შეამოწმეთ, შესული ხართ თუ არა ადმინის ანგარიშით, და სცადეთ ხელახლა.",

  problemsTitle: (count: number) =>
    `ფაილში ${count} შეცდომაა. გაასწორეთ Excel-ში და ატვირთეთ ხელახლა: სანამ ერთი შეცდომაც არის, არაფერი შეინახება.`,
  more: (count: number) => `და კიდევ ${count}`,
  colRow: "სტრიქონი",
  colColumn: "სვეტი",
  colProblem: "რა არის არასწორი",
  colValue: "რა წერია",

  fileTooLarge: "ფაილი 2 MB-ზე დიდია.",
  fileNotXlsx: "ეს .xlsx ფაილი არ არის. Excel-ში შეინახეთ როგორც „Excel Workbook (.xlsx)“.",
  fileNoSheet: "ფაილში ფურცელი ვერ მოიძებნა.",

  problems: {
    "no-header": "სათაურების სტრიქონი ვერ მოიძებნა. გამოიყენეთ შაბლონი: პირველ სტრიქონში სვეტების სახელები.",
    missingColumn: (header: string) => `აკლია სვეტი „${header}“.`,
    floor: "სართული უნდა იყოს მთელი რიცხვი, -5-დან 200-მდე.",
    number: "ბინის ნომერი ცარიელია ან 20 სიმბოლოზე გრძელია.",
    area: "ფართი უნდა იყოს დადებითი რიცხვი, მ²-ში.",
    price: "ფასი უნდა იყოს რიცხვი დოლარში, ან ცარიელი (ფასი მოთხოვნით).",
    status: "სტატუსი: თავისუფალი, დაჯავშნილი, გაყიდული ან მიუწვდომელი.",
    view: "ხედი: ზღვა, მთა, ქალაქი, პარკი, ტბა ან ეზო (რამდენიმე, მძიმით).",
    block: "ბლოკის სახელი 20 სიმბოლოზე გრძელია.",
    plan: "გეგმარების სახელი 60 სიმბოლოზე გრძელია.",
    duplicate: (row: number) => `ეს ნომერი უკვე არის ${row}-ე სტრიქონში.`,
    "too-many": "1500-ზე მეტი ბინა ერთ ფაილში არ მიიღება.",
    empty: "ფაილში ბინები ვერ მოიძებნა.",
    date: "Excel-მა ეს უჯრა თარიღად აქცია (მაგ. „7-02“ ჩაწერისას). მონიშნეთ სვეტი, Format Cells -> Text, და მნიშვნელობა თავიდან ჩაწერეთ. პანელიდან ჩამოტვირთულ შაბლონში ეს სვეტები უკვე ტექსტურია.",
  },

  /* the downloaded workbook */
  sheetUnits: "ბინები",
  sheetGuide: "ინსტრუქცია",
  sheetExample: "მაგალითი (არ იტვირთება)",
  statusListError: "აირჩიეთ სიიდან: თავისუფალი, დაჯავშნილი, გაყიდული ან მიუწვდომელი.",
  sheetsNote:
    "ფაილში სამი ფურცელია. ატვირთვისას იკითხება მხოლოდ პირველი, „ბინები“: „ინსტრუქცია“ და „მაგალითი“ საიტზე არასოდეს მოხვდება.",
  statusHint: "სტატუსს უჯრაში ისრით აირჩევთ: თავისუფალი, დაჯავშნილი, გაყიდული, მიუწვდომელი.",
  viewHint: "ხედისთვისაც არის სია, მაგრამ შეგიძლიათ ხელითაც ჩაწეროთ რამდენიმე, მძიმით: „ზღვა, ქალაქი“.",
  plansHint: (list: string) => `ამ პროექტის გეგმარებები, ზუსტად ასე დაწერეთ: ${list}`,
  exampleNote: "მაგალითი ფურცელზე „მაგალითი“ - შეავსეთ „ბინები“ იმავე ფორმით.",
  guideTitle: "როგორ შევავსო",
  guide: [
    "ერთი სტრიქონი, ერთი ბინა. სვეტების რიგი არ აქვს მნიშვნელობა, სათაურს აქვს: ქართულად, ინგლისურად ან რუსულად.",
    "სავალდებულოა: სართული, ბინის ნომერი, ფართი, სტატუსი. ბლოკი, გეგმარება, ფასი და ხედი არასავალდებულოა.",
    "სტატუსი: თავისუფალი, დაჯავშნილი, გაყიდული ან მიუწვდომელი (ან available, reserved, sold, unavailable).",
    "მიუწვდომელი ნიშნავს, რომ დეველოპერს ბინა გაყიდვაში ჯერ არ გამოუშვია. ეს გაყიდული ბინა არ არის.",
    "ფასი დოლარში, მთლიანი ბინის. ცარიელი ფასი საიტზე ჩანს როგორც „ფასი მოთხოვნით“; გაყიდულ ან მიუწვდომელ ბინაზე ფასი არ ჩანს.",
    "ხედი: ზღვა, მთა, ქალაქი, პარკი, ტბა, ეზო. რამდენიმე, მძიმით: „ზღვა, ქალაქი“.",
    "გეგმარება დაწერეთ ისე, როგორც პროექტის გეგმარებებშია (მაგ. „1+1“): მაშინ საიტი ბინასთან მის ნახაზს აჩვენებს.",
    "ერთი ბინის შესაცვლელად გამოიყენეთ ზემოთ მოცემული შახმატი. Excel გამოიყენეთ ბევრი ბინის ერთად განახლებისას.",
  ],
} as const;

/** Routine apartment edits on the board, without opening a spreadsheet. */
export const availabilityDirectUi = {
  title: "ბინის შეცვლა პირდაპირ აქ",
  hint: "აირჩიეთ ბინა სართულზე ან მოძებნეთ ნომრით. შეცვალეთ მონაცემი და შეინახეთ. Excel საჭიროა მხოლოდ ბევრი ბინის ერთად ატვირთვისას.",
  counts: (available: number, reserved: number, sold: number, unavailable: number) =>
    `თავისუფალი ${available} · დაჯავშნილი ${reserved} · გაყიდული ${sold} · მიუწვდომელი ${unavailable}`,
  block: "ბლოკი",
  singleBlock: "ერთი შენობა",
  search: "ბინის ძებნა",
  searchPlaceholder: "ბლოკი ან ნომერი",
  noMatch: "ბინა ვერ მოიძებნა.",
  apartment: (block: string, number: string, status: string) =>
    `ბინა ${block ? `${block} ` : ""}${number}, ${status}`,
  legend: "ნარინჯისფერი: თავისუფალი · მუქი: დაჯავშნილი · გადახაზული: გაყიდული · წყვეტილი ჩარჩო: მიუწვდომელი",
  choose: "შესაცვლელად აირჩიეთ ბინა მარცხნივ.",
  edit: "ბინა",
  number: "ბინის ნომერი",
  floor: "სართული",
  area: "ფართი, მ²",
  plan: "გეგმარება",
  price: "მთლიანი ფასი, $",
  priceRequest: "ფასი მოთხოვნით",
  status: "სტატუსი",
  statuses: { available: "თავისუფალი", reserved: "დაჯავშნილი", sold: "გაყიდული", unavailable: "მიუწვდომელი" },
  views: "ხედი",
  viewLabels: { sea: "ზღვა", mountain: "მთა", city: "ქალაქი", park: "პარკი", lake: "ტბა", yard: "ეზო" },
  reviewTitle: "შეამოწმეთ, რა შეიცვლება:",
  priceJump: (before: number, after: number) =>
    `ფასი ძალიან შეიცვალა: $${before.toLocaleString("en-US")} → $${after.toLocaleString("en-US")}. შეამოწმეთ ნულები. თუ სწორია, მონიშნეთ და შეინახეთ.`,
  invalid: "შეამოწმეთ სართული, ფართი, ფასი და სხვა ველები. ცვლილება არ შენახულა.",
  duplicate: "ამ ბლოკში ასეთი ნომრის ბინა უკვე არის.",
  save: "ბინის შენახვა",
  reset: "ცვლილების გაუქმება",
  saved: "ბინა შენახულია. საიტი განახლდა.",
  savedDelayed: "ბინა შენახულია. საიტი ერთ საათში განახლდება.",
  conflict: "ამ ბინის მონაცემები სხვამ შეცვალა. სია განახლდა, გადაამოწმეთ და სცადეთ ხელახლა.",
  failed: "ბინა ვერ შეინახა. სცადეთ ხელახლა.",
} as const;
