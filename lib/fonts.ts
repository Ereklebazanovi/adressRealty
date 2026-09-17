import {
  Archivo,
  Bodoni_Moda,
  Inter,
  Noto_Sans_Georgian,
  Noto_Serif_Georgian,
  Playfair_Display,
} from "next/font/google";

/*
 * Three scripts, four slots — shared by both root layouts.
 *
 * Archivo and Bodoni Moda carry Latin, which includes Azerbaijani ə and
 * Turkish ı/ğ/ş since both live in latin-ext. Neither ships Cyrillic or
 * Georgian, so Inter and Playfair are loaded with the Cyrillic subset *only*,
 * purely to catch Russian, and the Noto Georgian families catch Georgian. The
 * browser resolves this per glyph, so a single mixed string still renders.
 *
 * All six are loaded in the admin too, not out of symmetry: a leads table
 * shows the enquiry text a visitor sent, which can be in any of the five
 * languages. And `--font-display` in globals.css lists every variable — a
 * single undefined custom property in a font-family list invalidates the
 * whole declaration, so a layout that skipped one would lose its typeface
 * entirely rather than fall back gracefully.
 */

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const bodoni = Bodoni_Moda({
  variable: "--font-bodoni",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["cyrillic"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["cyrillic"],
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

/** The className that puts every font variable on the document element. */
export const fontVariables = [
  archivo.variable,
  bodoni.variable,
  inter.variable,
  playfair.variable,
  georgianSans.variable,
  georgianSerif.variable,
].join(" ");
