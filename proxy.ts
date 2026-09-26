import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, locales } from "@/lib/i18n";

/**
 * Every page lives under /[locale]. A request without a locale prefix is sent
 * to the default one — the client specified that first-time visitors land on
 * one language (English since 2026-09-26, Azerbaijani before), so there is
 * deliberately no Accept-Language negotiation here.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const hasLocale = locales.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`),
  );
  if (hasLocale) return;

  const url = request.nextUrl.clone();
  url.pathname = `/${defaultLocale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Skip the API, the admin panel, Next internals, the metadata files and
  // anything with a file extension.
  //
  // `api` and `admin` have to be named explicitly: neither carries a locale
  // and neither has a dot in its path, so without them /api/leads would be
  // redirected to /en/api/leads and every lead would 404, and /admin to
  // /en/admin, which does not exist either. The panel is single-language by
  // design — it lives outside /[locale] entirely.
  matcher: ["/((?!api|admin|_next|favicon.ico|icon.svg|.*\..*).*)"],
};
