import "server-only";
import { cache } from "react";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { mediaUrl } from "./data";

// The public discount pages for Google (#33): /descuentos and one page per
// category. They list real businesses and what they give, read from the live
// catalog. Nothing here needs a session: no codes, no limits, no internal
// fields, no test businesses, and nothing at all while the catalog is off.

/** The address that answers 200 (the bare domain redirects here). */
export const SITE_URL = "https://www.rideperks.app";

/** URL slug → catalog category, with the words people search for. */
export const SEO_CATEGORIES = {
  gasolina: {
    category: "combustible",
    name: "Gasolina",
    title: "Descuentos en gasolina para conductores en Panamá",
    lead: "Ahorra en combustible en estaciones aliadas. Para conductores y motorizados de Uber, inDrive, PedidosYa y Uber Eats.",
    about:
      "El combustible es el gasto más grande de quien maneja todo el día. Con RidePerks generas un código en la app al llegar a la estación aliada y el descuento se aplica en el momento.",
  },
  comida: {
    category: "comida",
    name: "Comida",
    title: "Descuentos en comida para conductores en Panamá",
    lead: "Come por menos entre viaje y viaje en restaurantes y cafeterías aliadas.",
    about:
      "Entre viajes o entregas siempre toca parar a comer. Con RidePerks pagas menos en restaurantes y cafeterías aliadas mostrando un código desde tu teléfono.",
  },
  taller: {
    category: "mantenimiento",
    name: "Taller y mantenimiento",
    title: "Descuentos en taller y mantenimiento de auto en Panamá",
    lead: "Cambio de aceite, llantas, lavado y revisiones con descuento para conductores.",
    about:
      "Un carro que trabaja todos los días necesita mantenimiento seguido. RidePerks te da descuentos en talleres, lubricentros y lavados aliados.",
  },
  salud: {
    category: "salud",
    name: "Salud",
    title: "Descuentos en salud y farmacia para conductores en Panamá",
    lead: "Farmacias, clínicas y bienestar con descuento para quien vive al volante.",
    about:
      "Horas sentado, sol y tráfico pasan factura. RidePerks suma descuentos en farmacias, clínicas y servicios de salud aliados.",
  },
} as const;
export type SeoSlug = keyof typeof SEO_CATEGORIES;

export function seoSlug(category: string): SeoSlug | null {
  const hit = Object.entries(SEO_CATEGORIES).find(
    ([, c]) => c.category === category,
  );
  return hit ? (hit[0] as SeoSlug) : null;
}

/** How many businesses each category page lists. */
export function categoryCounts(businesses: { category: string }[]) {
  const counts: Record<string, number> = {};
  for (const b of businesses) {
    const slug = seoSlug(b.category);
    if (slug) counts[slug] = (counts[slug] || 0) + 1;
  }
  return counts;
}

export type PublicBusiness = {
  id: string;
  name: string;
  category: string;
  /** First line of the address only: the area, not a full street address. */
  area: string | null;
  logo: string | null;
  benefits: { title: string; discount: string | null }[];
};

/**
 * Active businesses with at least one current benefit, newest first. An
 * empty list when the catalog is off or the database doesn't answer: these
 * pages must never break the public site.
 */
export const publicCatalog = cache(async (): Promise<PublicBusiness[]> => {
  try {
    const db = getSupabaseAdmin();
    const live = await db
      .from("rp_settings")
      .select("value")
      .eq("key", "catalog_live")
      .maybeSingle();
    if (live.error || live.data?.value !== true) return [];
    const today = new Date().toLocaleDateString("en-CA", {
      timeZone: "America/Panama",
    });
    const { data, error } = await db
      .from("rp_benefits")
      .select(
        "title,discount_label,created_at,rp_businesses!inner(id,name,category,address,logo_path,is_active,is_test)",
      )
      .eq("is_active", true)
      .eq("rp_businesses.is_active", true)
      .eq("rp_businesses.is_test", false)
      .or(`valid_from.is.null,valid_from.lte.${today}`)
      .or(`valid_until.is.null,valid_until.gte.${today}`)
      .order("created_at", { ascending: false })
      .limit(500);
    if (error || !data) return [];
    const byId = new Map<string, PublicBusiness>();
    for (const row of data as unknown as {
      title: string;
      discount_label: string | null;
      rp_businesses: {
        id: string;
        name: string;
        category: string;
        address: string | null;
        logo_path: string | null;
      };
    }[]) {
      const b = row.rp_businesses;
      let entry = byId.get(b.id);
      if (!entry) {
        entry = {
          id: b.id,
          name: b.name,
          category: b.category,
          area: (b.address || "").split(/[,\n]/)[0].trim() || null,
          logo: mediaUrl(b.logo_path),
          benefits: [],
        };
        byId.set(b.id, entry);
      }
      if (entry.benefits.length < 3)
        entry.benefits.push({ title: row.title, discount: row.discount_label });
    }
    return [...byId.values()];
  } catch {
    return [];
  }
});
