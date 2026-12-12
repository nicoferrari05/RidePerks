import "server-only";
import { after } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { sendEmail } from "@/lib/email";
import { brandEmail } from "@/lib/email-layout";

// Someone may be guessing business PINs: after 40 wrong ones in an hour,
// across every address, the team gets one email (at most every 6 hours).
// Staff typing it wrong a few times never gets near that.
const WRONG_PER_HOUR = 40;

/** Counts a wrong PIN after the response is sent; never throws. */
export function schedulePinAlert() {
  try {
    after(countWrongPin);
  } catch {
    void countWrongPin();
  }
}

/** True while the bucket still has room; null if the database didn't answer. */
async function within(key: string, limit: number, seconds: number) {
  const { data, error } = await getSupabaseAdmin().rpc("rp_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_seconds: seconds,
  });
  return error ? null : Boolean(data);
}

async function countWrongPin() {
  try {
    if ((await within("pin:wrong", WRONG_PER_HOUR, 3600)) !== false) return;
    if ((await within("pin:alert", 1, 6 * 3600)) !== true) return;
    console.error("[pin] many wrong PINs in the last hour");
    const to = process.env.SUPPORT_EMAIL;
    if (!to) return;
    const site = process.env.SITE_URL || "https://rideperks.app";
    const text =
      "Hubo más de " + WRONG_PER_HOUR + " intentos con un PIN incorrecto en la última hora. " +
      "Puede que alguien esté tratando de adivinar el PIN de un comercio.";
    const advice =
      "Revisa los usos recientes de cada comercio y cambia el PIN de los que tengan usos que no reconozcan.";
    const url = site + "/admin/businesses";
    await sendEmail(
      to,
      "Muchos intentos de PIN incorrectos · RidePerks",
      text + "\n\n" + advice + "\n\n" + url,
      brandEmail({
        site,
        preheader: "Puede que alguien esté adivinando el PIN de un comercio.",
        title: "Muchos intentos de PIN.",
        blocks: [
          { kind: "text", text },
          { kind: "text", text: advice },
        ],
        action: { label: "Ver comercios", url },
      }),
    );
  } catch (e) {
    console.error("[pin]", e instanceof Error ? e.message : e);
  }
}
