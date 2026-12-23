import type { MapBusiness } from "@/lib/map-area";

// No map on Android for now (the user's decision, December 4, 2026).
// react-native-maps draws Google Maps there, which needs a Google Maps API
// key, and Google Cloud asked for a payment to open the billing account the
// key requires. Android shows the Comercios list without the map; each card
// and the benefit detail keep "Cómo llegar", a plain Google Maps link that
// needs no key. iPhone keeps BusinessMap.tsx (Apple Maps, no key).
//
// To bring it back: either a Google Maps key (GOOGLE_MAPS_ANDROID_API_KEY,
// see app.config.ts) and delete this file, or a map without Google, such as
// MapLibre with OpenFreeMap tiles like the web.
export function BusinessMap(_: {
  businesses: MapBusiness[];
  located?: boolean;
  onBenefits?: (business: { id: string; name: string }) => void;
}) {
  return null;
}
