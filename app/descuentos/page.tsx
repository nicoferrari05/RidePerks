import type { Metadata } from "next";
import { SHARE_IMAGE } from "@/lib/share";
import DiscountsPage, { faqJsonLd } from "@/components/site/DiscountsPage";
import { SITE_URL, categoryCounts, publicCatalog } from "@/lib/platform/public-catalog";

// Public page for Google (#33): every business with a current benefit.
// Rebuilt at most once an hour from the live catalog.
export const revalidate = 3600;

const title = "Descuentos para conductores en Panamá · RidePerks";
const description =
  "Descuentos en gasolina, comida, taller y salud para conductores y motorizados de Uber, inDrive, PedidosYa y Uber Eats en Panamá.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: SITE_URL + "/descuentos" },
  openGraph: {
    title,
    description,
    url: SITE_URL + "/descuentos",
    siteName: "RidePerks",
    locale: "es_PA",
    type: "website",
    images: [SHARE_IMAGE],
  },
  twitter: { card: "summary_large_image", title, description, images: [SHARE_IMAGE] },
};

export default async function Page() {
  const businesses = await publicCatalog();
  const counts = categoryCounts(businesses);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd()).replace(/</g, "\\u003c") }}
      />
      <DiscountsPage
        slug={null}
        title="Descuentos para conductores en Panamá"
        lead="Gasolina, comida, taller y salud con descuento para conductores y motorizados de Uber, inDrive, PedidosYa y Uber Eats. Una membresía, todos los comercios aliados."
        about="Los comercios aliados dan un beneficio a los miembros de RidePerks. Generas un código en la app, lo muestras al pagar y el descuento se aplica en el momento."
        businesses={businesses}
        counts={counts}
      />
    </>
  );
}
