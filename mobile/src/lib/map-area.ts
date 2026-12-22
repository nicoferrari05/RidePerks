// The part of Panama the business map shows: Panama City. Same numbers as
// lib/platform/map-area.ts on the web; change both together (the branch
// helpers below are copies of the web ones too).
export const PANAMA_CITY = {
  latitude: 9.0,
  longitude: -79.52,
  latitudeDelta: 0.2,
  longitudeDelta: 0.2,
  minZoom: 10.5,
  maxZoom: 18,
  bounds: {
    southWest: { latitude: 8.84, longitude: -79.8 },
    northEast: { latitude: 9.2, longitude: -79.24 },
  },
};

/** A business's other location (set by RidePerks in the admin). */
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
