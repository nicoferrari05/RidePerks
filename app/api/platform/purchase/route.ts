import { NextRequest, NextResponse } from "next/server";
import { currentProfile } from "@/lib/platform/data";
import { setPurchaseAmount } from "@/lib/platform/counter";
import { AppError } from "@/lib/platform/app-api";
// Business account: notes what the driver spent, right after a use
// (optional). The rules live in lib/platform/counter.ts.
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin)
    return NextResponse.json({ error: "Solicitud no autorizada." }, { status: 403 });
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      throw new AppError("Solicitud inválida.", 400);
    }
    return NextResponse.json(
      await setPurchaseAmount(await currentProfile(), body?.token, body?.amount),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    if (e instanceof AppError)
      return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Intenta nuevamente." }, { status: 500 });
  }
}
