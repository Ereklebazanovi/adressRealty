# Office self-sufficiency: verification and remaining acceptance

2026-09-29. A-C implemented. No paid AI service, live document write or client
workbook/row fixture was added to the repository.

## Verified against actual input

- Read `projects/tbilisi-boulevard` and `availability/tbilisi-boulevard`
  through anonymous REST GET requests. Snapshots stayed under ignored
  `artifacts/`; no credentials were printed.
- Read `C:/Users/admin/Desktop/Tbilisi Boulevard Price.xlsx` with the same
  `readXlsxWorkbook` and `proposeWorkbook` used by the browser. All eight
  sheets are visible to the chooser; the two hidden sheets start excluded.
- Explicit choices reproduce the office's current policy: blank statuses
  mean available; select the 20%-down-payment **total** price on DA and DB;
  select DB's second Balcony column for bedrooms. No developer-specific
  exception is embedded in the importer.
- Result: 317 apartments, zero differences against the live snapshot on
  block, apartment number, floor, layout, area, price, status and views.
- Exercised the direct-edit function for all 317 stored maps, including
  Firestore's key ordering. Locally selling the cheapest available apartment
  changed the project headline from $40,960 to $49,600.
- The full local preparation path generated four plans, highest listed floor
  7 and an initial market-rate suggestion of $1,528/m². The stored parsers,
  draft restoration and publication validation all accepted the result.
- Synthetic tests reproduce reordered sheets, ambiguous prices, duplicated
  headings, date traps, unknown columns, hidden-sheet choices, status errors,
  formula errors, duplicate apartments, omissions and changed map ordering.
  The existing template round-trip remains covered, with its instruction and
  example sheets excluded by default.

## Decisions and limits

- Only available apartments set advertised minima. Reserved and sold ones
  remain on the board, but never supply a price for an available offer.
  Unknown prices render as price on request; no sold-price fallback.
- A stored `boardPlan` keeps a renamed display plan attached to its original
  source layout. Existing ids, drawings and translations survive. Old ids
  remain reachable when a source layout disappears.
- Known source anomalies remain **unmodified**. Board-derived one-bedroom
  minima are 40.8 m² / $73,407; two-bedroom minima are 45.9 m² / $81,629.
  The original hand-prepared summaries excluded disputed rows. The importer
  flags near-equal areas with different layouts, but only the developer can
  confirm the correct bedroom count. Areas retain the source's decimals.
- Workbook colours are warnings, never status decisions. Unknown views are
  omitted; recognized views are visible in the complete review table.
- A missing apartment must be retained or explicitly marked sold. Uploads
  compare the original board snapshot inside a transaction, so an intervening
  edit cannot be silently overwritten. Invalid rows block all writes.
- New-project drafts stay on the same browser/device, separated by broker
  account. They are not published or synchronized between phone and laptop.
  Accepted rows and unfinished form values survive a reload; raw workbook
  mappings must be selected again if the page is closed before acceptance.
- New project and board publish together, using the broker's existing rules.
  This task needs no new collection or security-rule publication. The
  concurrent home-page editing work has its own deployment requirements.
- Input is `.xlsx` up to 2 MB, 50 sheets, 1,500 apartments and 60 layouts per
  project. PDF/photo price reading and paid services are not implemented.
  Drawings named by area are assigned by the office, never guessed.

## Not yet verified

The browser tool returned no available browsers; creating an in-app browser
also failed. No authenticated browser run, screenshot inspection at 390px or
desktop, real transaction, live revalidation-after-sale, or founder timing
test was performed. Build, lint, logic tests and local anonymous HTTP checks
cannot substitute for those observations.

## ტელეფონით შემოწმება, გამოქვეყნების გარეშე

1. შედით `/admin/projects/new`-ზე. პირველ ნაბიჯზე უნდა ჩანდეს ფაილის
   ატვირთვა და განმარტება, რომ მონახაზი ჯერ საიტზე არ არის.
2. ატვირთეთ რეალური Excel იმავე მოწყობილობიდან. დატოვეთ DB, DA, EA, EB,
   CA, CB. Promenada და Seaside მონიშნული არ უნდა იყოს.
3. თუ დეველოპერთან შეთანხმებული წესი უცვლელია, ცარიელი სტატუსისთვის
   აირჩიეთ „თავისუფალი“. DA/DB-ზე ფასად აირჩიეთ
   `20% Down Payment total price`. DB-ზე აირჩიეთ დაჯგუფება საძინებლებით
   და საძინებლების სვეტად მეორე `Balcony` (სვეტი 8).
4. დააჭირეთ „შედეგის შემოწმებას“. უნდა მიიღოთ 317 ბინა. გახსენით
   მინიშნებები და სრული ცხრილი; გადაამოწმეთ დაჯავშნილი ბინები და ფასები.
   ორი დამალული პროექტის ბინები შედეგში არ უნდა იყოს.
5. დაადასტურეთ შემოწმება და გამოიყენეთ მონახაზში. უნდა მიიღოთ ოთხი
   გეგმარება. ფასები/ფართები დათვლილია; სახელისა და ნახაზის შეცვლა შეგიძლიათ.
6. გადადით ფოტოებზე, მონაცემებსა და ტექსტებზე. დაუმთავრებელი მონახაზისთვის
   ბოლო ნაბიჯი უნდა ასახელებდეს დანაკლისს და გამოქვეყნება დაბლოკილი იყოს.
   ამ საცდელი გავლისას ფოტოებს ნუ ატვირთავთ და პროექტს ნუ გამოაქვეყნებთ.
7. განაახლეთ გვერდი იმავე მოწყობილობაზე. მონახაზი და 317 ბინა უნდა
   აღდგეს. სხვა მოწყობილობაზე ეს მონახაზი არ გამოჩნდება.
8. გაიმეორეთ ლეპტოპზე და შეამოწმეთ ტექსტების კითხვა, სვეტების არჩევა,
   სრული ცხრილის გვერდულად გადაადგილება და შემდეგ/უკან ღილაკები.

ცოცხალი გაყიდვისა და გამოქვეყნების შემოწმება ცალკე თანხმობას მოითხოვს:
მომხმარებლის მიერ დამტკიცებულ საცდელ პროექტში გამოაქვეყნეთ მონაცემები,
ყველაზე იაფი თავისუფალი ბინა მონიშნეთ გაყიდულად და შეადარეთ ბარათის ფასი
დარჩენილი თავისუფალი ბინების მინიმუმს. შემდეგ გამოიყენეთ ცვლილების
გაუქმება. რეალურ პროექტზე ამას ავტომატურად ნუ გაუშვებთ.
