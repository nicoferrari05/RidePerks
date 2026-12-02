import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { checkUnsubscribe } from "@/lib/unsubscribe";

// Stops the monthly summary email (lib/monthly.ts). Two callers: the
// confirmation button on /unsubscribe, and mail apps' one-click unsubscribe
// (RFC 8058: a POST to the List-Unsubscribe address). Both send the signed
// u and t from the email's link.
export async function POST(request: NextRequest) {
  const url = request.nextUrl;
  let u = url.searchParams.get("u"),
    t = url.searchParams.get("t");
  if (!u || !t) {
    const form = await request.formData().catch(() => null);
    u = String(form?.get("u") ?? "");
    t = String(form?.get("t") ?? "");
  }
  if (!checkUnsubscribe(u, t))
    return NextResponse.json({ error: "Enlace inválido." }, { status: 400 });
  const { error } = await getSupabaseAdmin()
    .from("rp_profiles")
    .update({ summary_email: false })
    .eq("id", u);
  if (error) return NextResponse.json({ error: "Intenta nuevamente." }, { status: 500 });
  // A form post from our page goes back to it; a mail app only needs 200.
  if (request.headers.get("content-type")?.includes("application/x-www-form-urlencoded") && !url.searchParams.get("u"))
    return NextResponse.redirect(new URL("/unsubscribe?done=1", request.url), 303);
  return NextResponse.json({ ok: true });
}
