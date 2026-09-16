# Address Realty — Showcase Platform

პრემიუმ საინვესტიციო უძრავი ქონების ვიტრინა (Boutique Real Estate Showcase &
Lead Generation Platform).
Next.js 16 (App Router, Turbopack) · React 19 · Tailwind CSS v4 · Motion.

---

## ლოკალური გაშვება

```bash
npm install
npm run dev      # http://localhost:3000  →  რედირექტი /az-ზე
npm run build    # production build
npm run lint
```

> `next dev`-ის ქეში მარშრუტების გადაწყობის შემდეგ შეიძლება მოძველდეს
> (Turbopack panic „Failed to write app endpoint"). ამ შემთხვევაში:
> `rm -rf .next` და თავიდან გაშვება.

## Vercel-ზე ატვირთვა

1. Vercel → **Add New… → Project** → repo-ს import.
2. დამატებითი კონფიგურაცია **არ სჭირდება**. Environment variables ჯერ არ გვაქვს.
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
| 3.4 Click Attribution, Callback ფორმები | ⬜ III ეტაპი |
| 3.5 Admin Panel / Mini-CRM + Firebase | ⬜ III ეტაპი |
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
  [locale]/
    layout.tsx                    root layout: შრიფტები, metadata, hreflang
    page.tsx                      მთავარი გვერდი
    projects/[slug]/page.tsx      პროექტის შიდა გვერდი
components/
  site/                           მთავარი გვერდის სექციები
    locale-context.tsx            აქტიური ენა + t()
    filter-context.tsx            Hero-ს ძიება ↔ showcase-ის ბადე
  project/                        შიდა გვერდის ბლოკები
    project-detail.tsx            hero, about, ინფრასტრუქტურა
    gallery.tsx                   გალერეა + lightbox
    floor-plans.tsx               ტაბები + SVG გეგმა + WhatsApp CTA
  ui/                             მრავალჯერ გამოსაყენებელი ელემენტები
lib/
  i18n.ts                         ენების კონფიგი, Localized<T>, pick(), hreflang
  dictionary.ts                   UI ტექსტები ხუთივე ენაზე
  data.ts                         პროექტები, გეგმები, კონტენტი
  site.ts                         საკონტაქტო კონფიგი და SEO
  utils.ts                        cn(), formatAmount()
```

`AGENTS.md`-ს ბლოკს `next dev` თვითონ წერს — commit-ში დატოვება ნორმალურია.
