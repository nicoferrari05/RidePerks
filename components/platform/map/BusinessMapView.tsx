"use client";
import { useEffect, useState } from "react";
import {
  Map,
  MapMarker,
  MarkerContent,
  MarkerLabel,
  MarkerTooltip,
} from "@/components/ui/mapcn-marker-label";
import { PANAMA_CITY, placeName, type MapPoint } from "@/lib/platform/map-area";

// Spanish copy for MapLibre's own controls and the two-finger hint.
const LOCALE = {
  "NavigationControl.ZoomIn": "Acercar",
  "NavigationControl.ZoomOut": "Alejar",
  "AttributionControl.ToggleAttribution": "Créditos del mapa",
  "CooperativeGesturesHandler.WindowsHelpText": "Usa Ctrl + rueda para acercar el mapa",
  "CooperativeGesturesHandler.MacHelpText": "Usa Cmd + rueda para acercar el mapa",
  "CooperativeGesturesHandler.MobileHelpText": "Usa dos dedos para mover el mapa",
};

// The partner businesses on a map of Panama City, one pin per place (main
// address and each branch). A pin brings that business's card in the list
// below into view and briefly highlights it.
export default function BusinessMapView({ points }: { points: MapPoint[] }) {
  // On touch screens one finger keeps scrolling the page; two move the map.
  const [touch] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches,
  );
  const [active, setActive] = useState<{ id: string; key: string; at: number } | null>(null);

  useEffect(() => {
    if (!active) return;
    const card = document.getElementById("comercio-" + active.id);
    if (!card) return;
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.setAttribute("data-flash", "");
    const t = setTimeout(() => card.removeAttribute("data-flash"), 1600);
    return () => clearTimeout(t);
  }, [active]);

  return (
    <Map
      center={PANAMA_CITY.center}
      zoom={PANAMA_CITY.zoom}
      minZoom={PANAMA_CITY.minZoom}
      maxZoom={PANAMA_CITY.maxZoom}
      maxBounds={PANAMA_CITY.bounds}
      cooperativeGestures={touch}
      locale={LOCALE}
    >
      {points.map((p) => {
        // Branches carry their own name so two pins of one business differ.
        const title = p.main ? p.name : p.name + " · " + placeName(p);
        return (
          <MapMarker
            key={p.key}
            longitude={p.longitude}
            latitude={p.latitude}
            onClick={() => setActive({ id: p.id, key: p.key, at: Date.now() })}
          >
            <MarkerContent>
              <span
                role="button"
                aria-label={"Ver " + title}
                className="rp-map-pin"
                data-active={active?.key === p.key ? "" : undefined}
              />
              <MarkerLabel position="bottom" className="rp-map-label">
                {p.name}
              </MarkerLabel>
            </MarkerContent>
            <MarkerTooltip>{title + " · " + p.address}</MarkerTooltip>
          </MapMarker>
        );
      })}
    </Map>
  );
}
