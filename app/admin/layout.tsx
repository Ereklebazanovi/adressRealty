import type { Metadata, Viewport } from "next";
import { LocaleProvider } from "@/components/site/locale-context";
import { ThemeProvider } from "@/components/site/theme-provider";
import { AuthProvider } from "@/components/admin/auth-provider";
import { fontVariables } from "@/lib/fonts";
import "../globals.css";

/**
 * The admin panel's own root layout.
 *
 * A second root layout, sibling to `app/[locale]/layout.tsx`, because the
 * panel is not a localized page: it has one audience and one language, and it
 * must not inherit the site's intro animation, scroll rail or hreflang set.
 * `proxy.ts` excludes `admin` from the locale redirect for the same reason.
 */

export const metadata: Metadata = {
  title: "ადმინ-პანელი · Address Realty",
  // The panel is a public, empty shell — the security rules are what protect
  // the data — but there is no reason for it to be in an index.
  robots: { index: false, follow: false, nocache: true },
};

export const viewport: Viewport = {
  // The panel's own ground, not the site's cream.
  themeColor: "#f5f7f9",
  colorScheme: "light dark",
};

export default function AdminLayout({
  children,
}: LayoutProps<"/admin">) {
  return (
    <html
      lang="ka"
      // next-themes writes the class before paint, which the server cannot
      // know about; without this React reports it as a hydration mismatch.
      suppressHydrationWarning
      // `admin-ui` re-points the ground, ink and hairline role tokens for the
      // whole panel — see app/globals.css. It is on <html> so the scrollbar
      // and the overscroll gutter follow it too.
      className={`admin-ui ${fontVariables} h-full antialiased`}
    >
      <body className="min-h-full bg-ivory font-sans text-petrol">
        <ThemeProvider>
          {/*
           * The panel speaks Georgian, so the locale is fixed rather than
           * routed. It is provided at all because shared components —
           * ThemeToggle among them — resolve their labels through `t()`, and
           * "ka" is the truthful answer here rather than a stand-in.
           */}
          <LocaleProvider locale="ka">
            <AuthProvider>{children}</AuthProvider>
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
