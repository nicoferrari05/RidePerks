import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { getMonthlySavings, getTotalSavings, rateLimit } from "./data";
import type { Profile } from "./types";

// "Compartir mi ahorro": a 1080×1350 image (Instagram and WhatsApp size)
// with the driver's savings and their invitation link. Generated on request
// from the signed-in driver's own data; nothing about them goes in the URL.
//
// It is the app's "Ahorraste" screen as a picture (December 22, 2026): the
// start-up waves, the white logo, the amount, and a white panel with the code
// to join. No drawn buttons: nothing in a picture can be tapped. Its files
// are in assets/share-card (made by artifacts/share-assets.py).

const BRAND = { ink: "#0b1220", muted: "#4b5568", soft: "rgba(255,255,255,0.88)", white: "#ffffff" };

/** The lockup at 340 wide, its own shape. */
const LOGO = { width: 340, height: 61 };

const site = () => (process.env.SITE_URL || "https://rideperks.app").replace(/^https?:\/\//, "");
// Read once per server instance (they never change at runtime). Literal
// paths so the build only ships these files with the route.
const assets = Promise.all([
  readFile(join(process.cwd(), "assets/share-card/Geist-Medium.ttf")),
  readFile(join(process.cwd(), "assets/share-card/Geist-SemiBold.ttf")),
  readFile(join(process.cwd(), "assets/share-card/logo-white.png")),
  readFile(join(process.cwd(), "assets/share-card/waves.jpg")),
]).then(([medium, semibold, logo, waves]) => ({
  medium,
  semibold,
  logo: "data:image/png;base64," + logo.toString("base64"),
  waves: "data:image/jpeg;base64," + waves.toString("base64"),
}));

export async function shareCard(p: Profile) {
  // Drawing the image is the most expensive thing a driver can ask for.
  await rateLimit("share-card:" + p.id, 30, 3600);
  const [monthly, total, code] = await Promise.all([
    getMonthlySavings(p.id),
    getTotalSavings(p.id),
    getSupabaseAdmin().rpc("rp_referral_code", { p_driver: p.id }),
  ]);
  const useMonth = monthly.total > 0;
  return shareCardImage({
    amount: useMonth ? monthly.total : total.total,
    thisMonth: useMonth,
    code: (code.data as string | null) || "",
  });
}

const usd = (n: number) =>
  "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** The image itself, from plain values (also used for previews). */
export async function shareCardImage({
  amount,
  thisMonth,
  code,
}: {
  amount: number;
  thisMonth: boolean;
  code: string;
}) {
  const { medium, semibold, logo, waves } = await assets;
  const link = site().replace(/^www\./, "") + "/r/" + code;
  const value = usd(amount);
  // As large as the width allows: "$8.00" and "$1,234.50" both fill it.
  const size = Math.min(280, Math.floor(912 / (value.length * 0.545)));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "96px 84px 84px",
          color: BRAND.white,
          fontFamily: "Geist",
          backgroundColor: "#0262d0",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={waves} width={1080} height={1350} alt="" style={{ position: "absolute", top: 0, left: 0 }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} width={LOGO.width} height={LOGO.height} alt="" />

        {amount > 0 ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ fontSize: 56, color: BRAND.soft }}>{thisMonth ? "Este mes ahorré" : "Ya ahorré"}</div>
            <div style={{ marginTop: 6, fontSize: size, fontWeight: 600, letterSpacing: "-0.05em", lineHeight: 1.08 }}>{value}</div>
            <div style={{ marginTop: 6, fontSize: 56, color: BRAND.soft }}>con RidePerks</div>
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              fontSize: 156,
              fontWeight: 600,
              letterSpacing: "-0.05em",
              lineHeight: 1.06,
            }}
          >
            <div>Tu trabajo</div>
            <div>rinde más.</div>
          </div>
        )}

        <div
          style={{
            display: "flex",
            width: "100%",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "44px 48px",
            borderRadius: 48,
            background: BRAND.white,
            color: BRAND.ink,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 40, fontWeight: 600, letterSpacing: "-0.02em" }}>Únete con mi código</div>
            <div style={{ marginTop: 6, fontSize: 30, color: BRAND.muted }}>{link}</div>
          </div>
          <div style={{ fontSize: 60, fontWeight: 600, letterSpacing: "0.05em" }}>{code}</div>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1350,
      fonts: [
        { name: "Geist", data: medium, weight: 500, style: "normal" },
        { name: "Geist", data: semibold, weight: 600, style: "normal" },
      ],
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}
