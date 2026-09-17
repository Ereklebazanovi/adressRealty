# Address Realty — Showcase Platform

პრემიუმ საინვესტიციო უძრავი ქონების ვიტრინა (Boutique Real Estate Showcase &
Lead Generation Platform).
Next.js 16 (App Router, Turbopack) · React 19 · Tailwind CSS v4 · Motion.

---

## ლოკალური გაშვება

```bash
npm install
cp .env.example .env.local   # და შეივსოს Firebase-ის მნიშვნელობებით
npm run dev      # http://localhost:3000  →  რედირექტი /az-ზე
npm run build    # production build
npm run lint
```

> `next dev`-ის ქეში მარშრუტების გადაწყობის შემდეგ შეიძლება მოძველდეს
> (Turbopack panic „Failed to write app endpoint"). ამ შემთხვევაში:
> `rm -rf .next` და თავიდან გაშვება.

## Vercel-ზე ატვირთვა

1. Vercel → **Add New… → Project** → repo-ს import.
2. **Environment variables** — `.env.example`-ის ექვსივე `NEXT_PUBLIC_FIREBASE_*`
   ცვლადი უნდა დაემატოს Production / Preview / Development-ზე. მათ გარეშე
   საიტი აიგება და იმუშავებს, მაგრამ `/api/leads` 503-ს დააბრუნებს და
   ლიდები არ შეინახება.
3. დომენი `adressrealty.com` მიება Vercel → Settings → Domains-ში.

---

## მარშრუტიზაცია და მრავალენოვნება

**5 ენა, URL-დონეზე. Default: აზერბაიჯანული (`az`)** — დამკვეთის სამიზნე
აუდიტორია აზერბაიჯანელი და თურქი ინვესტორებია.

```
/                                  → 307 რედირექტი /az-ზე  (proxy.ts)
/az  /tr  /en  /ka  /ru            → მთავარი გვერდი
/az/projects/next-address-batumi   → პროექტის შიდა გვერდი
```

ყველა მარშრუტი **SSG-ით იგება** (38 გვერდი: 5 ენა + 5×6 პროექტი).
თითოეულ გვერდს აქვს სწორი `canonical` და სრული `hreflang` ნაკრები
`x-default`-ით.

### Field-level i18n მოდელი

თარგმნადი ყველა მნიშვნელობა არის `Localized<T>` — ობიექტი ხუთივე ენით,
რომელიც `pick()`-ით იხსნება:

```ts
district: {
  az: "Yeni Bulvar, sahil zolağı",
  tr: "Yeni Bulvar, sahil şeridi",
  en: "New Boulevard, seafront",
  ka: "ახალი ბულვარი, ზღვისპირა ზოლი",
  ru: "Новый бульвар, первая линия моря",
}
```

სერვერზე: `pick(field, locale)` · კლიენტზე: `const { t } = useLocale(); t(field)`

- **ენის წყარო URL-ია.** `app/[locale]/layout.tsx` კითხულობს სეგმენტს და
  `LocaleProvider`-ს გადასცემს. `localStorage` აღარ გამოიყენება.
- **Fallback ჯაჭვი:** `az → tr → en`, `tr → az → en`, `ka → en`, `ru → en`.
- **`dynamicParams = false`** — უცნობი ენა ან slug 404-ია, არა runtime-რენდერი.
- ენის გადართვა ინახავს მიმდინარე გვერდს (`localizePath`).

---

## სად რა იცვლება

| რისი შეცვლა გინდა | ფაილი |
| --- | --- |
| ენების სია, default ენა, fallback ჯაჭვი | `lib/i18n.ts` |
| საიტის UI ტექსტები ხუთივე ენაზე | `lib/dictionary.ts` |
| პროექტები (ფასი, ROI, გალერეა, ინფრასტრუქტურა, გეგმები) | `lib/data.ts` → `projects` |
| ბინების ტიპების სქემატური გეგმები | `lib/data.ts` → `planLayouts` |
| უპირატესობები, მეტრიკები, დეველოპერები | `lib/data.ts` |
| ტელეფონი, WhatsApp, email, დომენი | `lib/site.ts` |
| SEO title / description | `lib/site.ts` → `siteMeta` |
| ფერები და შრიფტები | `app/globals.css` (`@theme`) |

ბრენდის ფერები ამოღებულია ლოგოს არტვორკიდან:
`#c15e36` (მთავარი ტერაკოტა) · `#fcd2be` · `#f7f4ef` (კრემი).

---

## ბექენდი — Firebase & ლიდების აღრიცხვა

Firebase პროექტი: **`adressrealty-72be6`** (Firestore, Frankfurt / `europe-west3`).

### კონფიგი

ვებ-კონფიგი ექვს `NEXT_PUBLIC_FIREBASE_*` ცვლადში ჯდება (`.env.example`).
**ეს არ არის საიდუმლო** — ის მხოლოდ პროექტს იდენტიფიცირებს და არაფერზე
არ ავტორიზებს; მონაცემებს Security Rules იცავს. Service-account გასაღები
`NEXT_PUBLIC_`-ში ვერასოდეს ჩაიდება.

| ფაილი | რას აკეთებს |
| --- | --- |
| `lib/firebase/config.ts` | ცვლადების წაკითხვა + `isFirebaseConfigured` |
| `lib/firebase/app.ts` | app/Firestore სინგლტონი (HMR-ზე რეგისტრი, არა მოდულის ცვლადი) |
| `lib/firebase/collections.ts` | `COLLECTIONS` — `projects`, `leads`, `settings` |
| `lib/firebase/leads.ts` | Firestore-ში ჩაწერა, 8 წმ ტაიმაუტით |
| `lib/firebase/index.ts` | ერთადერთი შესასვლელი — `@/lib/firebase` |

კონფიგის არქონა **build-ს არ ტეხს**: საიტი მთლიანად სტატიკურია და
Firebase-ის გარეშეც იგება. მხოლოდ `/api/leads` ხდება 503 და ლოგში
ასახელებს რომელი ცვლადი აკლია.

### Click-to-Lead ნაკადი

```
ვიზიტორის კლიკი  →  useLeadCapture()  →  navigator.sendBeacon('/api/leads')
                          ↓                         ↓
                  ბრაუზერი მაშინვე            POST route handler
                  მიჰყვება ბმულს              ვალიდაცია → Firestore
                  (WhatsApp / tel:)                  ↓
                                              leads/{autoId}, status: "new"
```

`sendBeacon` არჩეულია განზრახ: მოთხოვნა ბრაუზერს გადაეცემა და **გვერდის
დახურვასაც გადაურჩება** — რაც `tel:` ბმულზე ან popup-blocker-ის შემთხვევაში
კრიტიკულია. თუ ბრაუზერი beacon-ს არ მიიღებს, fallback-ია
`fetch(..., { keepalive: true })`. ორივე შემთხვევაში კლიკის დაფიქსირება
**ვერასოდეს აყოვნებს და ვერასოდეს აჩერებს ნავიგაციას** — WhatsApp იხსნება
მიუხედავად იმისა, ჩაწერა მოხდა თუ არა.

**15 წამიანი dedupe** — ორმაგი დაწკაპუნება ან ხელახალი კლიკი ერთი განზრახვაა,
არა ორი ლიდი.

### რა ჩაწერს ერთი კლიკი

| ველი | მაგალითი | წყარო |
| --- | --- | --- |
| `channel` | `whatsapp` · `call` · `email` | რომელ ღილაკს დააჭირა |
| `placement` | `enquiry_bar` · `floor_plans` · `project_card` · `contact_section` · `header` · `footer` · `fab` | საიტის რომელი წერტილი |
| `locale` | `az` | URL-ის სეგმენტი |
| `path` | `/az/projects/next-address-batumi` | გვერდი |
| `project` | `{ slug, name, city }` | რომელ პროექტს უყურებდა |
| `unit` | `{ type: "oneBed", areaSqm: 54, priceFromUsd: 121000 }` | **არჩეული ტაბი კლიკის მომენტში** |
| `message` | ის წინასწარ შევსებული ტექსტი, რომელიც WhatsApp-ში გაიგზავნა | `dict.detail.unitEnquiry` |
| `status` | `new` | **სერვერი** — request-იდან არ იღება |
| `createdAt` | `serverTimestamp()` | **სერვერი** — არა ვიზიტორის საათი |
| `context` | `{ country, referer, userAgent }` | request-ის header-ები |

`status` და `createdAt` მხოლოდ სერვერზე იწერება, რომ გაგზავნილმა body-მ
ლიდი ვერ დაათარიღოს უკან და ვერ ჩააგდოს პირდაპირ `won`-ში. **IP მისამართი
განზრახ არ ინახება** — ლიდს ქვეყანა აკვალიფიცირებს, თვითონ მისამართი
მხოლოდ პასუხისმგებლობაა.

### `/api/leads`

`POST` მარტო. `GET` არ არსებობს — ლიდები საჯარო ვებიდან იწერება, იკითხება
მხოლოდ ავტორიზებული პანელიდან (Next.js თვითონ აბრუნებს 405-ს).

| პასუხი | როდის |
| --- | --- |
| `201 { ok, id }` | ჩაიწერა |
| `400` | არავალიდური JSON, უცნობი `channel` / `placement` / `locale` |
| `403` | სხვა origin-იდან მოსული POST |
| `503` | Firebase არაკონფიგურირებული (deploy-ს ცვლადები აკლია) |
| `502` | Firestore-ის ჩაწერა ჩავარდა — ლიდი payload-ითვე ლოგშია |

> `proxy.ts`-ის matcher-ს **`api` გამორიცხული აქვს**. ამის გარეშე
> `/api/leads` `/az/api/leads`-ზე გადამისამართდებოდა და ყველა ლიდი 404-ით
> დაიკარგებოდა.

### Security Rules — ✋ ჯერ არ არის გამოქვეყნებული

ბაზა **Test Mode-შია**: ახლა ყველაფერი ნებადართულია, ვადის გასვლის შემდეგ —
ყველაფერი აკრძალული. `firestore.rules` მზადაა და გამოქვეყნებას საჭიროებს
(Console → Firestore → Rules → Publish, ან `firebase deploy --only
firestore:rules`).

რას აწესებს: `leads` საჯაროდ **append-only** — ვალიდირებული ჩანაწერის
დამატება შეიძლება, წაკითხვა / ჩამონათვალი / შეცვლა / წაშლა — მხოლოდ
ბროკერისთვის. `projects` და `settings` — საჯაროდ იკითხება, იწერება მხოლოდ
ბროკერით. დანარჩენი ყველაფერი — უარი.

ბროკერს `isAdmin()` ორი გზით ცნობს: `admins/{uid}` დოკუმენტით (კონსოლიდან
ხელით იქმნება, service account არ სჭირდება — ამიტომ Auth-ის ჩართვისთანავე
მუშაობს) **ან** `admin: true` custom claim-ით (უკეთესია, როცა service
account გვექნება — ტოკენშივე ზის და წესის შემოწმებას დოკუმენტის წაკითხვა
არ უჯდება). არცერთს მომხმარებელი თავად ვერ მიიწერს: `admins` არავისთვის
არ არის ჩასაწერი, claim-ს კი მხოლოდ სერვერი აყენებს.

---

## Proposal-ის სკოუპი — რა გაკეთდა და რა რჩება

| Proposal-ის პუნქტი | სტატუსი |
| --- | --- |
| 3.1 Dark Luxury Hero | ✅ |
| 3.1 Quick Search Bar (ქალაქი / სტატუსი / ბიუჯეტი) | ✅ მუშა ფილტრი |
| 3.1 Featured Projects (4–6) | ✅ 6 პროექტი |
| 3.1 Trust & Authority + დეველოპერების ზოლი | ✅ |
| 3.1 სწრაფი კონსულტაციის ბანერი | ✅ |
| i18n — 5 ენა, URL-დონეზე, canonical + hreflang | ✅ |
| Project Card: ჰოვერი, სტატუსი, ორმაგი ვალუტა, მინ. ფართობი | ✅ |
| 3.3 შიდა გვერდი: Hero, პასპორტი, ორმაგი ვალუტა | ✅ |
| 3.3 გალერეა Lightbox-ით (კლავიატურა + ისრები) | ✅ |
| 3.3 ინფრასტრუქტურის ბადე | ✅ |
| 3.3 ბინების ტიპოლოგია და გეგმარებები (ტაბები) | ✅ სქემატური |
| 3.4 Smart WhatsApp Routing (კონკრეტული ბინის მონაცემებით) | ✅ |
| 3.3 ინტერაქტიული რუკა (Google Maps) | ⬜ |
| 3.2 ცალკე კატალოგის გვერდი + ოთახების ფილტრი | ⬜ |
| 3.4 Click Attribution (კლიკი → ლიდი Firestore-ში) | ✅ |
| 3.4 Callback ფორმები | ⬜ |
| 3.5 Firebase ინფრასტრუქტურა + leads კოლექცია | ✅ |
| 3.5 Admin Panel / Mini-CRM (/admin) | ⬜ შემდეგი ეტაპი |
| Firestore Security Rules გამოქვეყნება | ⬜ **Test Mode-ის ვადამდე** |
| Cloudinary pipeline | ⬜ (ახლა Unsplash + next/image) |
| ვალუტის კურსი ეროვნული ბანკიდან | ⬜ ახლა სტატიკური ~2.70 |

---

## გასათვალისწინებელი — გამოქვეყნებამდე

- **AZ / TR / RU ტექსტები** პირველი ვერსიაა და **მშობლიურ ენაზე მოლაპარაკის
  რევიზია სჭირდება** — განსაკუთრებით `az`, რომელსაც სამიზნე აუდიტორია
  პირველად ხედავს.
- **გეგმარებები სქემატურია.** `planLayouts` ხატავს ოთახებს SVG-ით და მხოლოდ
  პროპორციას აჩვენებს — ეს არ არის რეალური საპროექტო ნახაზი. დეველოპერის
  ოფიციალური Floor Plan-ებით ჩანაცვლებისას `UnitPlan`-ს დაემატოს `planImage`.
- **პროექტების მონაცემები** (`lib/data.ts`) დემო-შევსებაა: ფასები, ROI,
  ჩაბარების ვადები, სართულიანობა და მისამართები კლიენტთან უნდა დადასტურდეს.
- **პარტნიორი დეველოპერების სია** placeholder-ია — ზოლი ბიზნეს-ურთიერთობას
  აცხადებს, საჯარო გაშვებამდე დასადასტურებელია.
- **ლარის კურსი** სტატიკურად ~2.70-ია.
- **ფოტოები** Unsplash-იდან მოდის (`next.config.ts` → `remotePatterns`).

---

## სტრუქტურა

```
proxy.ts                          / → /az რედირექტი
app/
  globals.css                     დიზაინ-სისტემა (@theme)
  icon.svg                        favicon ბრენდის მარკით
  api/leads/route.ts              POST → ლიდი Firestore-ში
  [locale]/
    layout.tsx                    root layout: შრიფტები, metadata, hreflang
    page.tsx                      მთავარი გვერდი
    projects/[slug]/page.tsx      პროექტის შიდა გვერდი
components/
  site/                           მთავარი გვერდის სექციები
    locale-context.tsx            აქტიური ენა + t()
    filter-context.tsx            Hero-ს ძიება ↔ showcase-ის ბადე
    use-lead-capture.ts           sendBeacon კლიკიდან /api/leads-ზე
  project/                        შიდა გვერდის ბლოკები
    project-detail.tsx            hero, about, ინფრასტრუქტურა
    gallery.tsx                   გალერეა + lightbox
    floor-plans.tsx               ტაბები + SVG გეგმა + WhatsApp CTA
  ui/                             მრავალჯერ გამოსაყენებელი ელემენტები
lib/
  firebase/                       app სინგლტონი, COLLECTIONS, ლიდის ჩაწერა
  leads.ts                        ლიდის ტიპები + boundary-ვალიდაცია
  i18n.ts                         ენების კონფიგი, Localized<T>, pick(), hreflang
  dictionary.ts                   UI ტექსტები ხუთივე ენაზე
  data.ts                         პროექტები, გეგმები, კონტენტი
  site.ts                         საკონტაქტო კონფიგი და SEO
  utils.ts                        cn(), formatAmount()
firestore.rules                   Security Rules — გამოსაქვეყნებელია
```

`AGENTS.md`-ს ბლოკს `next dev` თვითონ წერს — commit-ში დატოვება ნორმალურია.
