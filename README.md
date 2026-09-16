# Address Realty — Landing Page

პრემიუმ საინვესტიციო უძრავი ქონების ვიტრინა (Boutique Real Estate Showcase &
Lead Generation Platform).
Next.js 16 (App Router, Turbopack) · React 19 · Tailwind CSS v4 · Motion.

---

## ლოკალური გაშვება

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run lint
```

## Vercel-ზე ატვირთვა

1. Vercel → **Add New… → Project** → repo-ს import.
2. დამატებითი კონფიგურაცია **არ სჭირდება** — Vercel თავად ცნობს Next.js-ს.
   Environment variables ამ ეტაპზე არ გვაქვს.
3. დომენი `adressrealty.com` მიება Vercel → Settings → Domains-ში.

---

## მრავალენოვნება (i18n)

**5 ენა. Default: აზერბაიჯანული (`az`)** — დამკვეთის სამიზნე აუდიტორია
აზერბაიჯანელი და თურქი ინვესტორებია.

`az` · `tr` · `en` · `ka` · `ru`

### მოდელი

თარგმნადი ყველა მნიშვნელობა არის `Localized<T>` — ობიექტი ხუთივე ენით
(**field-level i18n**), რომელიც `pick()`-ით იხსნება:

```ts
district: {
  az: "Yeni Bulvar, sahil zolağı",
  tr: "Yeni Bulvar, sahil şeridi",
  en: "New Boulevard, seafront",
  ka: "ახალი ბულვარი, ზღვისპირა ზოლი",
  ru: "Новый бульвар, первая линия моря",
}
```

კომპონენტში:

```tsx
const { t, locale, setLocale } = useLocale();
<p>{t(project.district)}</p>
```

- **Fallback ჯაჭვი:** `az → tr → en`, `tr → az → en`, `ka → en`, `ru → en`.
  თარგმანის ნაკლულობა ცარიელ ტექსტს არასდროს დატოვებს.
- **არჩეული ენა** ინახება `localStorage`-ში და `<html lang>` ავტომატურად
  განახლდება.
- მოდელი **routing-agnostic-ია**: როცა URL-დონის ლოკალიზაცია (`/az`, `/tr`, …)
  დაემატება, შეიცვლება მხოლოდ ენის *წყარო* — მონაცემთა ფენა უცვლელი რჩება.

---

## სად რა იცვლება

| რისი შეცვლა გინდა | ფაილი |
| --- | --- |
| ენების სია, default ენა, fallback ჯაჭვი | `lib/i18n.ts` |
| საიტის UI ტექსტები ხუთივე ენაზე | `lib/dictionary.ts` |
| პროექტები (ფასი, ROI, ფოტო, უბანი, ჩაბარება) | `lib/data.ts` → `projects` |
| უპირატესობები, მეტრიკები, დეველოპერები | `lib/data.ts` |
| ფილტრის ვარიანტები | `lib/data.ts` |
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
| 3.1 Trust & Authority | ✅ |
| 3.1 პარტნიორი დეველოპერების ზოლი | ✅ (ტექსტური wordmark-ები) |
| 3.1 სწრაფი კონსულტაციის ბანერი | ✅ |
| i18n ჩონჩხი | ✅ 5 ენა, default `az` |
| Project Card: ჰოვერი, სტატუსი, ორმაგი ვალუტა, მინ. ფართობი | ✅ |
| **i18n URL-დონეზე** (`/az`, `/tr`, …) + hreflang | ⬜ შემდეგი ეტაპი |
| 3.2 კატალოგის გვერდი + ოთახების ფილტრი | ⬜ II ეტაპი |
| 3.3 პროექტის შიდა გვერდი (Floor Plans, გალერეა, რუკა) | ⬜ II ეტაპი |
| 3.4 Click Attribution, Callback ფორმები | ⬜ III ეტაპი |
| 3.5 Admin Panel / Mini-CRM + Firebase | ⬜ III ეტაპი |
| Cloudinary pipeline | ⬜ II ეტაპი (ახლა Unsplash + next/image) |
| ვალუტის კურსი ეროვნული ბანკიდან | ⬜ ახლა სტატიკური ~2.70 |

---

## გასათვალისწინებელი — გამოქვეყნებამდე

- **AZ / TR / RU ტექსტები** პირველი ვერსიაა და **მშობლიურ ენაზე მოლაპარაკის
  რევიზია სჭირდება** — განსაკუთრებით `az`, რომელსაც სამიზნე აუდიტორია
  პირველად ხედავს.
- **პროექტების მონაცემები** (`lib/data.ts`) დემო-შევსებაა: ფასები, ROI,
  ჩაბარების ვადები და მისამართები კლიენტთან უნდა დადასტურდეს.
- **პარტნიორი დეველოპერების სია** placeholder-ია. საჯარო გაშვებამდე უნდა
  დადასტურდეს, ვისთან არის რეალური ხელშეკრულება — ზოლი ბიზნეს-ურთიერთობას
  აცხადებს.
- **ლარის კურსი** სტატიკურად ~2.70-ია. ცოცხალი კურსი — II ეტაპი.
- **სამუშაო საათები** კონტაქტის ბლოკში დასაზუსტებელია.
- **ფოტოები** Unsplash-იდან მოდის (`next.config.ts` → `remotePatterns`).
  რეალური რენდერებით ჩანაცვლებისას ჰოსტი იქვე დაემატოს.

---

## სტრუქტურა

```
app/
  layout.tsx            შრიფტები, metadata, html shell
  page.tsx              სექციების კომპოზიცია + LocaleProvider
  globals.css           დიზაინ-სისტემა (@theme)
  icon.svg              favicon ბრენდის მარკით
components/
  site/                 გვერდის სექციები
    locale-context.tsx  აქტიური ენა + t()
    filter-context.tsx  Hero-ს ძიება ↔ showcase-ის ბადე
  ui/                   მრავალჯერ გამოსაყენებელი ელემენტები
lib/
  i18n.ts               ენების კონფიგი, Localized<T>, pick()
  dictionary.ts         UI ტექსტები ხუთივე ენაზე
  data.ts               პროექტები და კონტენტი
  site.ts               საკონტაქტო კონფიგი და SEO
  utils.ts              cn(), formatAmount()
```

`AGENTS.md`-ს ბლოკს `next dev` თვითონ წერს — commit-ში დატოვება ნორმალურია.
