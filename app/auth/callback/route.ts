import { NextRequest, NextResponse } from "next/server";
import { createAuthClient } from "@/lib/platform/supabase";
import { safeNext } from "@/lib/platform/validation";
import {
  createRecoveryToken,
  RECOVERY_COOKIE_NAME,
  RECOVERY_MAX_AGE,
  RECOVERY_PATH,
} from "@/lib/recovery";
export async function GET(request: NextRequest) {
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
            {
              httpOnly: true,
              sameSite: "lax",
              secure: process.env.NODE_ENV === "production",
              path: RECOVERY_PATH,
              maxAge: RECOVERY_MAX_AGE,
            },
          );
        return response;
      }
    } catch {
      /* Display a recoverable authentication error. */
    }
  }
  return NextResponse.redirect(new URL("/login?error=expired", request.url));
}
