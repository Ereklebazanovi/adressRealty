import type { Metadata, Viewport } from "next";
import { SettingsProvider } from "@/components/site/settings-context";
import { ThemeProvider } from "@/components/site/theme-provider";
import { NotFoundView } from "@/components/site/not-found-view";
import { readSiteSettings } from "@/lib/firebase/settings-read";
import { fontVariables } from "@/lib/fonts";
import { dict } from "@/lib/dictionary";
import { defaultLocale, localeMeta, pick } from "@/lib/i18n";
import { site } from "@/lib/site";
import "./globals.css";

/**
 * The 404 page, for the whole application.
 * ასდასდასდ სად
 * ## Why this file and not `app/[locale]/not-found.tsx`
 *
 * The obvious version was written first and never rendered — not once, for
 * any URL shape. Measured, not assumed: a probe route whose only statement
 * was `notFound()` still produced the stock Next.js 404, as did an unknown
 * project slug, an unknown path under a locale, and an unknown path at the
 * root.
 *
 * The cause is this app's shape, and the framework documents it. A
 * `not-found.tsx` is composed with the root layout above it — and this app
 * has no single root layout. It has two, `app/[locale]/layout.tsx` and
 * `app/admin/layout.tsx`, and the first sits behind a dynamic segment. Those
 * are exactly the two cases the `global-not-found` documentation names as the
 * reason it exists.
 *
 * So this bypasses layouts and renders its own document, which is why the
 * fonts, the stylesheet and the providers are assembled here by hand rather
 * than inherited. It costs the `experimental.globalNotFound` flag, and that
 * cost is written down in `next.config.ts`.
 *
 * ## Why so little happens here
 *
 * Everything below `<body>` is one Client Component, and that is not the
 * usual preference inverted for no reason. This page is reached at the
 * routing level: it receives no `params`, and `proxy.ts` does not run for it
 * either — both measured — so on the server there is genuinely no way to
 * learn which of the five languages the visitor was reading. The router
 * context survives, so `usePathname()` can; see `NotFoundView`.
 *
 * What stays on the server is what does not depend on the locale: the cached
 * settings read, so the phone number on a 404 is the one the office answers.
 */

/**
 * In the default locale, necessarily.
 *
 * Metadata is generated on the server, which is the one place the language is
 * unknown — so the `<title>` of a 404 is Azerbaijani whoever asks. It is a
 * tab label on a page search engines are told to skip, and the body it labels
 * is in the right language; buying five titles would mean giving up the
 * server render of everything else on the page.
 */
export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: `${pick(dict.notFound.title, defaultLocale)} · ${site.name}`,
  description: pick(dict.notFound.description, defaultLocale),
  // Next.js already sends `noindex` alongside a 404 status. Repeating it here
  // costs nothing and makes the intent legible from this file.
  robots: { index: false, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#f7f4ef",
  colorScheme: "light dark",
};

/**
 * Rendered per request, and that is what makes the page multilingual.
 *
 * Prerendered, this page is built once with no URL attached, and the
 * `usePathname()` the language is read from resolves to the literal
 * `/_not-found` — measured: the failed address printed on the page came out
 * as that string and every locale rendered in Azerbaijani. Per request it
 * resolves to the address the visitor actually asked for, during the *server*
 * render, so the right language is in the first byte of HTML.
 *
 * The cost is one render for a page almost nobody should reach, against a
 * dead link that speaks the wrong language to every visitor who does.
 */
export const dynamic = "force-dynamic";

export default async function GlobalNotFound() {
  const settings = await readSiteSettings();

  return (
    <html
      // Corrected on the client once the path names a language — see the
      // effect in `NotFoundView`. The default is the honest server answer.
      lang={localeMeta[defaultLocale].htmlLang}
      suppressHydrationWarning
      className={`${fontVariables} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-ivory font-sans">
        <ThemeProvider>
          <SettingsProvider settings={settings}>
            <NotFoundView />
          </SettingsProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
