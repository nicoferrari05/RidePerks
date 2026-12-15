import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SHARE_IMAGE } from "@/lib/share";
import DiscountsPage, { faqJsonLd } from "@/components/site/DiscountsPage";
import {
  SEO_CATEGORIES,
  categoryCounts,
  publicCatalog,
  type SeoSlug,
  SITE_URL,
} from "@/lib/platform/public-catalog";

// One public page per category for Google (#33): /descuentos/gasolina,
// /comida, /taller, /salud. Other slugs are 404. Rebuilt at most hourly.
export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(SEO_CATEGORIES).map((categoria) => ({ categoria }));
}

type Props = { params: Promise<{ categoria: string }> };

function pick(categoria: string) {
  return categoria in SEO_CATEGORIES ? (categoria as SeoSlug) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = pick((await params).categoria);
  if (!slug) return {};
  const c = SEO_CATEGORIES[slug];
  const url = SITE_URL + "/descuentos/" + slug;
  const businesses = (await publicCatalog()).filter((b) => b.category === c.category);
  return {
    title: c.title + " · RidePerks",
    description: c.lead,
    alternates: { canonical: url },
    // An empty category is a thin page: keep it out of Google until it has businesses.
    robots: businesses.length ? undefined : { index: false, follow: true },
    openGraph: {
      title: c.title,
      description: c.lead,
      url,
      siteName: "RidePerks",
      locale: "es_PA",
      type: "website",
      images: [SHARE_IMAGE],
    },
    twitter: { card: "summary_large_image", title: c.title, description: c.lead, images: [SHARE_IMAGE] },
  };
}

export default async function Page({ params }: Props) {
  const slug = pick((await params).categoria);
  if (!slug) notFound();
  const c = SEO_CATEGORIES[slug];
  const all = await publicCatalog();
  const counts = categoryCounts(all);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd()).replace(/</g, "\\u003c") }}
      />
      <DiscountsPage
        slug={slug}
        title={c.title}
        lead={c.lead}
        about={c.about}
        businesses={all.filter((b) => b.category === c.category)}
        counts={counts}
      />
    </>
  );
}
