export type City = "tbilisi" | "batumi";
export type ProjectStatus = "construction" | "completed";

export type Project = {
  slug: string;
  name: string;
  developer: string;
  city: City;
  cityLabel: string;
  district: string;
  status: ProjectStatus;
  statusLabel: string;
  delivery: string;
  image: string;
  imageAlt: string;
  /** Starting price for the smallest unit. */
  priceUsd: number;
  priceGel: number;
  pricePerSqmUsd: number;
  /** Projected annual return, kept as a display string so it always reads as an estimate. */
  roi: string;
  unitTypes: string[];
  highlight: string;
};

/**
 * Curated showcase. Every figure here is placeholder copy for the client demo
 * and is meant to be replaced with the signed developer data.
 */
export const projects: Project[] = [
  {
    slug: "next-address-batumi",
    name: "Next Address Batumi",
    developer: "Orbi Group",
    city: "batumi",
    cityLabel: "ბათუმი",
    district: "ახალი ბულვარი, ზღვისპირა ზოლი",
    status: "construction",
    statusLabel: "მშენებარე",
    delivery: "2027 · IV კვარტალი",
    image:
      "https://images.unsplash.com/photo-1518005020951-eccb494ad742",
    imageAlt:
      "Curved glass residential tower rising against a clear sky, seen from below",
    priceUsd: 89_000,
    priceGel: 240_300,
    pricePerSqmUsd: 1_450,
    roi: "~12%",
    unitTypes: ["სტუდიო", "1+1", "2+1"],
    highlight: "პირველი ხაზი ზღვასთან · მართვის კომპანია · გარანტირებული დატვირთვა",
  },
  {
    slug: "krtsanisi-luxury-residence",
    name: "Krtsanisi Luxury Residence",
    developer: "Lisi Development",
    city: "tbilisi",
    cityLabel: "თბილისი",
    district: "კრწანისი",
    status: "construction",
    statusLabel: "მშენებარე",
    delivery: "2026 · III კვარტალი",
    image:
      "https://images.unsplash.com/photo-1613490493576-7fde63acd811",
    imageAlt:
      "Modern white villa with floor-to-ceiling glass and a reflecting pool",
    priceUsd: 165_000,
    priceGel: 445_500,
    pricePerSqmUsd: 1_890,
    roi: "~9.5%",
    unitTypes: ["2+1", "3+1", "პენტჰაუსი"],
    highlight: "დახურული ტერიტორია · კერძო ეზო · სადიპლომატო უბანი",
  },
  {
    slug: "vake-signature",
    name: "Vake Signature",
    developer: "Archi",
    city: "tbilisi",
    cityLabel: "თბილისი",
    district: "ვაკე, ჭავჭავაძის გამზირი",
    status: "completed",
    statusLabel: "დასრულებული",
    delivery: "ჩაბარებული",
    image:
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c",
    imageAlt:
      "Light-filled contemporary living room opening onto a terrace",
    priceUsd: 210_000,
    priceGel: 567_000,
    pricePerSqmUsd: 2_350,
    roi: "~8%",
    unitTypes: ["1+1", "2+1", "3+1"],
    highlight: "თეთრი კარკასი და სრული რემონტი · მზა ინფრასტრუქტურა",
  },
];

export const cityOptions = [
  { value: "all", label: "ყველა ქალაქი" },
  { value: "tbilisi", label: "თბილისი" },
  { value: "batumi", label: "ბათუმი" },
] as const;

export const statusOptions = [
  { value: "all", label: "ნებისმიერი სტატუსი" },
  { value: "construction", label: "მშენებარე" },
  { value: "completed", label: "დასრულებული" },
] as const;

export const priceOptions = [
  { value: "all", label: "ნებისმიერი ბიუჯეტი", min: 0, max: Infinity },
  { value: "under-100", label: "$100,000-მდე", min: 0, max: 100_000 },
  { value: "100-200", label: "$100,000 – $200,000", min: 100_000, max: 200_000 },
  { value: "over-200", label: "$200,000-დან", min: 200_000, max: Infinity },
] as const;

export type CityValue = (typeof cityOptions)[number]["value"];
export type StatusValue = (typeof statusOptions)[number]["value"];
export type PriceValue = (typeof priceOptions)[number]["value"];

export const advantages = [
  {
    icon: "percent",
    title: "0% საკომისიო მყიდველისთვის",
    body: "ჩვენი ანაზღაურება დეველოპერის მხრიდან მოდის. თქვენ იხდით ზუსტად იმავეს, რასაც გაყიდვების ოფისში გადაიხდიდით — არც ერთი ლარით მეტს.",
  },
  {
    icon: "tag",
    title: "პირდაპირი ფასები დეველოპერისგან",
    body: "პარტნიორული ხელშეკრულებები გვაძლევს წვდომას სტარტ-ფასებზე, დახურულ ეტაპებზე და ისეთ ლოტებზე, რომლებიც ღია ბაზარზე არ გამოდის.",
  },
  {
    icon: "scale",
    title: "სრული იურიდიული მხარდაჭერა",
    body: "ნასყიდობის ხელშეკრულების შემოწმება, ამონაწერი საჯარო რეესტრიდან, უცხოელი ინვესტორის დოკუმენტაცია და გარიგების სრული თანხლება.",
  },
  {
    icon: "chart",
    title: "ინვესტიციის რეალური გათვლა",
    body: "თითოეულ ლოტზე გიჩვენებთ საიჯარო პოტენციალს, დატვირთვის სცენარებს და უკუგების ვადას — არა სარეკლამო დაპირებებს.",
  },
] as const;

export const metrics = [
  { value: "0%", label: "საკომისიო მყიდველისთვის" },
  { value: "12+", label: "პარტნიორი დეველოპერი" },
  { value: "150+", label: "შერჩეული ლოტი პორტფელში" },
  { value: "2", label: "ქალაქი — თბილისი და ბათუმი" },
] as const;

/**
 * Placeholder partner wordmarks for the demo. Confirm every name with the
 * client before the public launch.
 */
export const developers = [
  "ORBI GROUP",
  "ARCHI",
  "LISI DEVELOPMENT",
  "M2",
  "AXIS",
  "DIRSI",
] as const;
