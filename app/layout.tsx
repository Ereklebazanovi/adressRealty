import type { Metadata, Viewport } from "next";
import {
  Inter,
  Noto_Sans_Georgian,
  Noto_Serif_Georgian,
  Playfair_Display,
} from "next/font/google";
import { site } from "@/lib/site";
import "./globals.css";

/*
 * Latin/Cyrillic comes from Inter and Playfair; Georgian glyphs are missing
 * from both, so the Noto Georgian families sit next in each stack and the
 * browser falls back per glyph. See --font-sans / --font-display in globals.css.
 */
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
});

const georgianSans = Noto_Sans_Georgian({
  variable: "--font-georgian-sans",
  subsets: ["georgian", "latin"],
  display: "swap",
});

const georgianSerif = Noto_Serif_Georgian({
  variable: "--font-georgian-serif",
  subsets: ["georgian", "latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} — ${site.taglineKa}`,
    template: `%s · ${site.name}`,
  },
  description: site.description,
  keywords: [
    "უძრავი ქონება",
    "ინვესტიცია",
    "თბილისი",
    "ბათუმი",
    "Address Realty",
    "real estate Georgia",
    "property investment Tbilisi",
  ],
  openGraph: {
    type: "website",
    locale: "ka_GE",
    url: site.url,
    siteName: site.name,
    title: `${site.name} — ${site.tagline}`,
    description: site.description,
  },
  twitter: {
    card: "summary_large_image",
    title: `${site.name} — ${site.tagline}`,
    description: site.description,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#0a0b0d",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ka"
      // Next.js 16 no longer overrides scroll-behavior during navigation
      // unless this attribute is present.
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${playfair.variable} ${georgianSans.variable} ${georgianSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-ink-950 font-sans">
        {children}
      </body>
    </html>
  );
}
