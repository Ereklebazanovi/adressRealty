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
  // Skip Next internals, the metadata files and anything with a file extension.
  matcher: ["/((?!_next|favicon.ico|icon.svg|.*\..*).*)"],
};
