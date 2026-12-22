import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { ADMIN_COOKIE_NAME, verifySessionToken } from "@/lib/adminAuth";
import {
  readRecoveryLink,
  RECOVERY_LINK_COOKIE,
  RECOVERY_PATH,
} from "@/lib/recovery";
import { ingestHeaders, ingestTarget, isIngest } from "@/lib/ingest";
import { adminCsp } from "@/lib/csp.mjs";
export const config = {
  matcher: [
    "/ingest/:path*",
    "/admin/:path*",
    "/api/admin/:path*",
    "/driver/:path*",
    "/business/:path*",
    "/login",
    "/register",
    "/recover",
    "/auth/:path*",
    "/account/:path*",
    "/api/platform/:path*",
  ],
};
/** An admin page, with the only number its scripts may carry (lib/csp.mjs).
 * Next reads it from the request's own header while it renders the page. */
function adminPage(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", adminCsp(nonce));
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", adminCsp(nonce));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Visits on their way to PostHog leave without the session cookies.
  if (isIngest(pathname)) {
    const target = ingestTarget(
      pathname,
      request.nextUrl.search,
      process.env.NEXT_PUBLIC_POSTHOG_REGION,
    );
    return NextResponse.rewrite(target, {
      request: { headers: ingestHeaders(request.headers, target.host) },
    });
  }
  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    if (pathname === "/api/admin/login") return NextResponse.next();
    if (pathname === "/admin/login") return adminPage(request);
    if (
      await verifySessionToken(request.cookies.get(ADMIN_COOKIE_NAME)?.value)
    ) {
      if (
        pathname.startsWith("/api/") &&
        !["GET", "HEAD", "OPTIONS"].includes(request.method) &&
        request.headers.get("origin") !== request.nextUrl.origin
      )
        return NextResponse.json(
          { error: "Solicitud no autorizada." },
          { status: 403 },
        );
      return pathname.startsWith("/api/")
        ? NextResponse.next()
        : adminPage(request);
    }
    if (pathname.startsWith("/api/"))
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    const url = new URL("/admin/login", request.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const businessPublic =
    pathname === "/business/login" || pathname === "/business/register";
  const loginPath = pathname.startsWith("/business")
    ? "/business/login"
    : "/login";
  const protectedPath =
    pathname.startsWith("/driver") ||
    (pathname.startsWith("/business") && !businessPublic) ||
    // Except for who comes from the recovery email: that link is their pass.
    (pathname.startsWith("/account") &&
      !(
        pathname === RECOVERY_PATH &&
        readRecoveryLink(request.cookies.get(RECOVERY_LINK_COOKIE)?.value)
      ));
  if (!url || !key) {
    if (protectedPath)
      return NextResponse.redirect(new URL(loginPath, request.url));
    return NextResponse.next();
  }
  let response = NextResponse.next({ request });
  const auth = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (values) => {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, {
            ...options,
            sameSite: "lax",
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
          }),
        );
      },
    },
  });
  // getClaims verifies the session JWT locally against the project's
  // asymmetric signing keys (no round trip to Supabase Auth on every
  // navigation) and still refreshes an expired session through the cookies.
  const { data } = await auth.auth.getClaims();
  if (!data?.claims?.sub && protectedPath) {
    const target = new URL(loginPath, request.url);
    target.searchParams.set("next", pathname + request.nextUrl.search);
    const redirect = NextResponse.redirect(target);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
