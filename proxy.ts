import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, locales } from "@/lib/i18n";

/**
 * Every page lives under /[locale]. A request without a locale prefix is sent
 * to the default one — the client specified that first-time visitors land on
 * Azerbaijani, so there is deliberately no Accept-Language negotiation here.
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
  // Skip the API, Next internals, the metadata files and anything with a file
  // extension. `api` has to be excluded explicitly: /api/leads carries no
  // locale and no dot, so without it a POST would be redirected to
  // /az/api/leads — which does not exist — and every lead would 404.
  matcher: ["/((?!api|_next|favicon.ico|icon.svg|.*\..*).*)"],
};
