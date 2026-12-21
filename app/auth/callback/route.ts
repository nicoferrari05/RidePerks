import { NextRequest, NextResponse } from "next/server";
import { createAuthClient } from "@/lib/platform/supabase";
import { safeNext } from "@/lib/platform/validation";
import {
  createRecoveryToken,
  recoveryCookieOptions,
  recoveryLinkToken,
  RECOVERY_COOKIE_NAME,
  RECOVERY_LINK_COOKIE,
  RECOVERY_PATH,
} from "@/lib/recovery";
// Two kinds of recovery link arrive here:
//  * ?type=recovery&token_hash=… is ours (lib/platform/recovery-email.ts).
//    It works in any browser or phone, whoever asked for it.
//  * ?code=… is Supabase's own email, used when Resend isn't configured. It
//    only works in the browser that asked, which holds the other half.
export async function GET(request: NextRequest) {
  const link = recoveryLinkToken(
    request.nextUrl.searchParams.get("type"),
    request.nextUrl.searchParams.get("token_hash"),
  );
  if (link) {
    const response = NextResponse.redirect(new URL(RECOVERY_PATH, request.url));
    response.cookies.set(RECOVERY_LINK_COOKIE, link, recoveryCookieOptions);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    try {
      const auth = await createAuthClient();
      const { data, error } = await auth.auth.exchangeCodeForSession(code);
      if (!error) {
        const response = NextResponse.redirect(
          new URL(
            safeNext(request.nextUrl.searchParams.get("next")),
            request.url,
          ),
        );
        // The only emailed link is the password recovery one: whoever opened
        // it may set a new password without the one they forgot.
        if (data.user)
          response.cookies.set(
            RECOVERY_COOKIE_NAME,
            createRecoveryToken(data.user.id),
            recoveryCookieOptions,
          );
        return response;
      }
    } catch {
      /* Display a recoverable authentication error. */
    }
  }
  return NextResponse.redirect(new URL("/login?error=expired", request.url));
}
