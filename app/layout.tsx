import type { Metadata, Viewport } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { SHARE_IMAGE } from "@/lib/share";
import Analytics from "@/components/Analytics";

// Primary body font — matches production (rideperks.app uses Geist).
const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

// Mono — the "voice of receipts": member IDs, savings math, small labels.
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

const title = "RidePerks · Tu trabajo rinde más.";
const description =
  "El club de beneficios para conductores de Uber, InDrive y PedidosYa en Panamá. Descuentos reales en gasolina, comida, mantenimiento y más. Crea tu cuenta.";

export const metadata: Metadata = {
  appleWebApp: { capable: true, title: "RidePerks", statusBarStyle: "default" },
  // Declared in full: setting `icons` here replaces the automatic link for
  // app/icon.png, so list every size explicitly.
  icons: {
    icon: [
      // "?v=2": the logo of December 16, 2026, past cached copies.
      { url: "/favicon.ico?v=2", sizes: "48x48" },
      { url: "/icon.png?v=2", type: "image/png", sizes: "512x512" },
    ],
    apple: "/apple-touch-icon.png?v=2",
  },
  metadataBase: new URL("https://rideperks.app"),
  title,
  description,
  openGraph: {
    title,
    description,
    url: "https://rideperks.app",
    siteName: "RidePerks",
    locale: "es_PA",
    type: "website",
    images: [SHARE_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [SHARE_IMAGE],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1220" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="es"
      // The platform theme script sets data-rp-theme before hydration.
      suppressHydrationWarning
      className={`${geist.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
