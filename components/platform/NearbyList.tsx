"use client";
import { Children, createContext, isValidElement, useContext, useMemo, useState } from "react";
import { LocateFixed } from "lucide-react";
import { distanceLabel, nearestKm, type Branch } from "@/lib/platform/map-area";

// Comercios → "Cerca de ti": asks the browser for the driver's location and
// orders the cards by the closest place of each business. The location stays
// in the browser; it is never sent to RidePerks.

type Item = {
  id: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  branches: Branch[];
};

const Distances = createContext<Record<string, number | null> | null>(null);

export function NearbyList({ items, children }: { items: Item[]; children: React.ReactNode }) {
  const [from, setFrom] = useState<{ latitude: number; longitude: number } | null>(null);
  const [status, setStatus] = useState<"idle" | "asking" | "denied" | "unsupported">("idle");
  const distances = useMemo(
    () =>
      from ? Object.fromEntries(items.map((b) => [b.id, nearestKm(b, from)])) : null,
    [items, from],
  );
  const cards = Children.toArray(children);
  const sorted = distances
    ? [...cards].sort((a, b) => {
        const km = (el: React.ReactNode) =>
          isValidElement(el) ? distances[String(el.key).replace(/^\.\$/, "")] ?? Infinity : Infinity;
        return km(a) - km(b);
      })
    : cards;
  function toggle() {
    if (from) {
      setFrom(null);
      return;
    }
    if (!("geolocation" in navigator)) {
      setStatus("unsupported");
      return;
    }
    setStatus("asking");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFrom({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        setStatus("idle");
      },
      () => setStatus("denied"),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 5 * 60 * 1000 },
    );
  }
  return (
    <>
      <div className="rp-nearby-bar">
        <button
          type="button"
          className="rp-chip"
          aria-pressed={Boolean(from)}
          onClick={toggle}
          disabled={status === "asking"}
        >
          <LocateFixed size={16} aria-hidden="true" />
          {status === "asking" ? "Buscando tu ubicación…" : "Cerca de ti"}
        </button>
        <p className="rp-muted" aria-live="polite">
          {status === "denied"
            ? "No pudimos ver tu ubicación. Revisa el permiso de ubicación del navegador."
            : status === "unsupported"
              ? "Este navegador no comparte la ubicación."
              : from
                ? "Ordenados por distancia en línea recta. Tu ubicación no sale de tu teléfono."
                : ""}
        </p>
      </div>
      <Distances.Provider value={distances}>
        <div className="rp-grid">{sorted}</div>
      </Distances.Provider>
    </>
  );
}

/** "a 1.2 km" under a business name while Cerca de ti is on. */
export function DistanceTag({ id }: { id: string }) {
  const km = useContext(Distances)?.[id];
  return typeof km === "number" ? <span className="rp-distance">{distanceLabel(km)}</span> : null;
}
