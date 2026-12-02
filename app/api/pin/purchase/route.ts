import { NextRequest, NextResponse } from "next/server";
import { pinBusiness } from "@/lib/platform/data";
import { setPurchaseAmountWithPin } from "@/lib/platform/counter";
import { AppError } from "@/lib/platform/app-api";
// A device signed in with the business PIN notes what the driver spent,
// right after a use (optional).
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
      await setPurchaseAmountWithPin(await pinBusiness(), body?.token, body?.amount),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    if (e instanceof AppError)
      return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Intenta nuevamente." }, { status: 500 });
  }
}
