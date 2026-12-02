import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { SESSION_KEY as SECRET } from "@/lib/portal/secret";

// Optimistic gate for the internal portal and the stock app: anything under /portal
// (except the login page) and /stock-app needs a valid session cookie. Pages re-check on the server too.

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/portal/login")) return NextResponse.next();
  const token = request.cookies.get("satoh_portal")?.value;
  if (token) {
    try {
      await jwtVerify(token, SECRET, { algorithms: ["HS256"] });
      return NextResponse.next();
    } catch {}
  }
  const url = new URL("/portal/login", request.url);
  if (pathname !== "/portal") url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/portal", "/portal/:path*", "/stock-app", "/stock-app/:path*"],
};
