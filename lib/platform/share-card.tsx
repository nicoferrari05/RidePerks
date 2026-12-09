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
// It wears the landing's identity: the navy lockup, the soft celeste-to-blue
// "silk" gradient, white chips, and the navy pill with the blue arrow circle.
// Brand values live here only, so a new brand book means editing this file
// (fonts in assets/share-card, logos in public/brand).

const BRAND = {
  ink: "#0b1220",
  muted: "#4b5568",
  iris: "#0066cc",
  ultra: "#3d8fe0",
  mist: "#eaf3fb",
};

const site = () => (process.env.SITE_URL || "https://rideperks.app").replace(/^https?:\/\//, "");
// Read once per server instance (they never change at runtime). Literal
// paths so the build only ships these files with the route.
const assets = Promise.all([
  readFile(join(process.cwd(), "assets/share-card/Geist-Medium.ttf")),
  readFile(join(process.cwd(), "assets/share-card/Geist-SemiBold.ttf")),
  readFile(join(process.cwd(), "public/brand/rideperks-lockup-navy.png")),
]).then(([medium, semibold, logo]) => ({
  medium,
  semibold,
  logo: "data:image/png;base64," + logo.toString("base64"),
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

function Pill({ children }: { children: string }) {
  return (
    <div
      style={{
        display: "flex",
        padding: "16px 28px",
        borderRadius: 999,
        background: "rgba(255,255,255,0.78)",
        color: BRAND.ink,
        fontSize: 30,
      }}
    >
      {children}
    </div>
  );
}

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
  const { medium, semibold, logo } = await assets;
  const link = site() + "/r/" + code;
  const value = usd(amount);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "84px 84px 72px",
          color: BRAND.ink,
          fontFamily: "Geist",
          backgroundColor: BRAND.mist,
          backgroundImage:
            "radial-gradient(circle at 12% 8%, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 42%), " +
            "linear-gradient(191deg, #eaf3fb 30%, #cfe4f5 47%, #a8d2ee 57%, #3d8fe0 77%, #0066cc 100%)",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} width={302} height={60} alt="" />

        <div style={{ display: "flex", flexDirection: "column" }}>
          {amount > 0 ? (
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 50, color: BRAND.muted }}>
                {thisMonth ? "Este mes ahorré" : "Ya ahorré"}
              </div>
              <div
                style={{
                  marginTop: 10,
                  fontSize: value.length > 8 ? 172 : 212,
                  fontWeight: 600,
                  letterSpacing: "-0.05em",
                  lineHeight: 1,
                }}
              >
                {value}
              </div>
              <div style={{ marginTop: 18, fontSize: 64, fontWeight: 600, letterSpacing: "-0.03em", color: BRAND.iris }}>
                con RidePerks.
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 132, fontWeight: 600, letterSpacing: "-0.05em", lineHeight: 1.05 }}>
                Tu trabajo
              </div>
              <div
                style={{
                  fontSize: 132,
                  fontWeight: 600,
                  letterSpacing: "-0.05em",
                  lineHeight: 1.05,
                  color: BRAND.iris,
                }}
              >
                rinde más.
              </div>
            </div>
          )}
          <div style={{ display: "flex", gap: 14, marginTop: 44 }}>
            <Pill>Combustible</Pill>
            <Pill>Comida</Pill>
            <Pill>Taller</Pill>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            padding: 44,
            borderRadius: 44,
            background: "#ffffff",
            boxShadow: "0 30px 60px -30px rgba(11,18,32,0.45)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 32, color: BRAND.muted }}>Únete con mi código</div>
            <div style={{ fontSize: 52, fontWeight: 600, letterSpacing: "0.12em" }}>{code}</div>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: 30,
              height: 104,
              padding: "0 14px 0 40px",
              borderRadius: 999,
              background: BRAND.ink,
              color: "#ffffff",
            }}
          >
            <div style={{ fontSize: 34, fontWeight: 600 }}>{link}</div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 76,
                height: 76,
                borderRadius: 38,
                background: BRAND.iris,
              }}
            >
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none">
                <path d="M7 17 17 7M8 7h9v9" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>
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
