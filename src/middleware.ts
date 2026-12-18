import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

const resolveLangFromPathname = (pathname: string) =>
  pathname === "/en" || pathname.startsWith("/en/") ? "en" : "ja";

export function middleware(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-omoi-lang", resolveLangFromPathname(request.nextUrl.pathname));

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
