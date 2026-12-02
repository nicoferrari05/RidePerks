import { NextResponse, type NextRequest } from "next/server";

// An invitation link from another driver (Recompensas → Invita y gana):
// opens the sign-up form with the code already filled in.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const code = (await params).code
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
  const target = new URL("/register", request.url);
  if (code) target.searchParams.set("ref", code);
  return NextResponse.redirect(target, 307);
}
