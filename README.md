# Address Realty — Landing Page

პრემიუმ საინვესტიციო უძრავი ქონების ვიტრინა (Boutique Real Estate Agency & Investment Showcase).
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

1. GitHub repo-ს შექმნა და push.
2. Vercel → **Add New… → Project** → repo-ს import.
3. დამატებითი კონფიგურაცია **არ სჭირდება** — Vercel თავად ცნობს Next.js-ს.
   Environment variables ამ ეტაპზე არ გვაქვს.
4. დომენი `adressrealty.com` მიება Vercel → Settings → Domains-ში.

---

## სად რა იცვლება

| რისი შეცვლა გინდა | ფაილი |
| --- | --- |
| ტელეფონი, WhatsApp, email, დომენი | `lib/site.ts` |
| ნავიგაციის პუნქტები, ენების სია | `lib/site.ts` |
| პროექტები (ფასი, ROI, ფოტო, სტატუსი) | `lib/data.ts` → `projects` |
| ფილტრის ვარიანტები (ქალაქი/სტატუსი/ბიუჯეტი) | `lib/data.ts` |
| უპირატესობები და მეტრიკები | `lib/data.ts` → `advantages`, `metrics` |
| პარტნიორი დეველოპერები | `lib/data.ts` → `developers` |
| ფერები და შრიფტები | `app/globals.css` (`@theme` ბლოკი) |

ბრენდის ფერები ამოღებულია ლოგოს არტვორკიდან:
`#c15e36` (მთავარი ტერაკოტა) · `#fcd2be` (ღია ატმისფერი) · `#f7f4ef` (კრემი).

---

## გასათვალისწინებელი — გამოქვეყნებამდე

- **პროექტების მონაცემები** (`lib/data.ts`) დემო-შევსებაა: ფასები, ROI, ჩაბარების
  ვადები და მისამართები კლიენტთან უნდა დადასტურდეს.
- **პარტნიორი დეველოპერების სია** placeholder-ია. საჯარო გაშვებამდე უნდა
  დადასტურდეს, ვისთან არის რეალური ხელშეკრულება.
- **ფოტოები** Unsplash-იდან მოდის (`next.config.ts` → `remotePatterns`).
  რეალური რენდერებით ჩანაცვლებისას ჰოსტი იქვე დაემატოს.
- **სამუშაო საათები** კონტაქტის ბლოკში (`components/site/contact-cta.tsx`)
  დასაზუსტებელია.
- **ენების გადამრთველი** ჯერ მხოლოდ ვიზუალური UI-ია — თარგმანი არ არის
  ჩართული. i18n შემდეგ ეტაპზე.

---

## სტრუქტურა

```
app/
  layout.tsx            შრიფტები, metadata, html shell
  page.tsx              სექციების კომპოზიცია
  globals.css           დიზაინ-სისტემა (@theme)
  icon.svg              favicon ბრენდის მარკით
components/
  site/                 გვერდის სექციები
  ui/                   მრავალჯერ გამოსაყენებელი ელემენტები
lib/
  site.ts               საკონტაქტო და საიტის კონფიგი
  data.ts               კონტენტი
  utils.ts              cn(), formatAmount()
```

`AGENTS.md`-ს ბლოკს `next dev` თვითონ წერს — commit-ში დატოვება ნორმალურია.
