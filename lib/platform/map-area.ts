// The part of Panama the business map shows: Panama City, from Panamá
// Oeste across the canal to Costa del Este and San Miguelito. The map can't
// be dragged outside it, which keeps it fast (few tiles) and on topic.
// mobile/src/lib/map-area.ts copies these numbers; change both together.
export const PANAMA_CITY = {
  center: [-79.52, 9.0] as [number, number],
  zoom: 11.4,
  minZoom: 10.5,
  maxZoom: 18,
  bounds: [
    [-79.8, 8.84],
    [-79.24, 9.2],
  ] as [[number, number], [number, number]],
};

/** A location besides the main address (rp_businesses.branches). */
export type Branch = {
  label: string | null;
  address: string;
  latitude: number | null;
  longitude: number | null;
};

/** One place a business can be found: its main address or a branch. */
export type Place = Branch & { key: string; main: boolean };

export type MapBusiness = {
  id: string;
  name: string;
  category: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  branches?: Branch[];
};

/** A pin on the map: one per place that has a point. */
export type MapPoint = Place & {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
};

const coordinate = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

/** The branches column as the screens use it (bad entries are dropped). */
export function readBranches(raw: unknown): Branch[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((e) => {
    if (!e || typeof e !== "object") return [];
    const r = e as Record<string, unknown>;
    if (typeof r.address !== "string" || !r.address.trim()) return [];
    const latitude = coordinate(r.latitude),
      longitude = coordinate(r.longitude);
    const point = latitude !== null && longitude !== null;
    return [
      {
        label: typeof r.label === "string" && r.label.trim() ? r.label.trim() : null,
        address: r.address.trim(),
        latitude: point ? latitude : null,
        longitude: point ? longitude : null,
      },
    ];
  });
}

/** Main address first, then each branch. */
export function businessPlaces(b: {
  id: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  branches?: Branch[] | null;
}): Place[] {
  return [
    {
      key: b.id + ":0",
      main: true,
      label: null,
      address: b.address,
      latitude: b.latitude ?? null,
      longitude: b.longitude ?? null,
    },
    ...(b.branches || []).map((branch, i) => ({
      ...branch,
      key: b.id + ":" + (i + 1),
      main: false,
    })),
  ];
}

/** Every pin to draw: each place of each business that has a point. */
export function mapPoints(list: MapBusiness[]): MapPoint[] {
  return list.flatMap((b) =>
    businessPlaces(b).flatMap((place) =>
      typeof place.latitude === "number" && typeof place.longitude === "number"
        ? [{ ...place, id: b.id, name: b.name, latitude: place.latitude, longitude: place.longitude }]
        : [],
    ),
  );
}

/** How a place is named in lists: the branch name, or Principal / Sucursal. */
export function placeName(place: Pick<Place, "label" | "main">) {
  return place.label || (place.main ? "Principal" : "Sucursal");
}

/**
 * A business that goes to its customers: the admin writes "A domicilio" (and
 * the area, if any) as its address and leaves the map empty, so there is
 * nowhere to give directions to.
 */
export function homeService(p: { address: string; latitude?: number | null }) {
  return typeof p.latitude !== "number" && /^a domicilio(?![\p{L}\d])/iu.test(p.address.trim());
}

/** "Cómo llegar": the exact point when there is one, else a search. */
export function directionsLink(b: {
  name: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
}) {
  if (typeof b.latitude === "number" && typeof b.longitude === "number")
    return (
      "https://www.google.com/maps/search/?api=1&query=" +
      b.latitude.toFixed(6) +
      "," +
      b.longitude.toFixed(6)
    );
  return (
    "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent(b.name + " " + b.address + " Panamá")
  );
}

/** Straight-line distance in km between two points (haversine). */
export function distanceKm(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
) {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLng = (b.longitude - a.longitude) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** "Cerca de ti": km to the business's closest place with a point, or null. */
export function nearestKm(
  b: Parameters<typeof businessPlaces>[0],
  from: { latitude: number; longitude: number },
) {
  let best: number | null = null;
  for (const place of businessPlaces(b))
    if (typeof place.latitude === "number" && typeof place.longitude === "number") {
      const km = distanceKm(from, { latitude: place.latitude, longitude: place.longitude });
      if (best === null || km < best) best = km;
    }
  return best;
}

/** "a 800 m", "a 2.4 km". */
export function distanceLabel(km: number) {
  return km < 1 ? "a " + Math.max(50, Math.round((km * 1000) / 50) * 50) + " m" : "a " + km.toFixed(1) + " km";
}
