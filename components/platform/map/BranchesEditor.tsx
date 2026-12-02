"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Branch } from "@/lib/platform/map-area";

// Admin → business editor: the business's other locations. Each one has an
// optional name, an address and an optional point on the map. Sent with the
// form as one JSON field, "branches" (checked again on the server and in the
// database).
const LocationPickerMap = dynamic(() => import("./LocationPickerMap"), {
  ssr: false,
  loading: () => null,
});

const MAX = 10;
type Row = Branch & { mapOpen: boolean };

export default function BranchesEditor({ initial }: { initial: Branch[] }) {
  const [rows, setRows] = useState<Row[]>(() =>
    initial.map((b) => ({ ...b, mapOpen: false })),
  );
  const change = (i: number, patch: Partial<Row>) =>
    setRows((list) => list.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const value = JSON.stringify(
    rows.map((r) => ({
      label: r.label?.trim() || null,
      address: r.address.trim(),
      latitude: r.latitude,
      longitude: r.longitude,
    })),
  );
  return (
    <fieldset className="rp-field rp-branch-editor">
      <legend>Sucursales (opcional)</legend>
      <input type="hidden" name="branches" value={value} />
      <p className="rp-muted">
        Otras direcciones donde aplican los mismos beneficios. Aparecen en
        Comercios, en el mapa y en cada beneficio.
      </p>
      {rows.map((r, i) => {
        const n = i + 1;
        const point =
          r.latitude !== null && r.longitude !== null
            ? { lat: r.latitude, lng: r.longitude }
            : null;
        return (
          <div className="rp-branch-row" key={i}>
            <div className="rp-field">
              <label htmlFor={`branch-label-${n}`}>
                Nombre de la sucursal {n} (opcional)
              </label>
              <input
                id={`branch-label-${n}`}
                value={r.label || ""}
                maxLength={60}
                placeholder="Por ejemplo: Vía España"
                onChange={(e) => change(i, { label: e.target.value })}
              />
            </div>
            <div className="rp-field">
              <label htmlFor={`branch-address-${n}`}>
                Dirección de la sucursal {n}
              </label>
              <input
                id={`branch-address-${n}`}
                value={r.address}
                required
                minLength={3}
                maxLength={250}
                onChange={(e) => change(i, { address: e.target.value })}
              />
            </div>
            {r.mapOpen && (
              <div
                className="rp-map-frame"
                role="group"
                aria-label={`Ubicación de la sucursal ${n}`}
              >
                <LocationPickerMap
                  point={point}
                  onChange={(p) =>
                    change(i, {
                      latitude: Number(p.lat.toFixed(6)),
                      longitude: Number(p.lng.toFixed(6)),
                    })
                  }
                />
              </div>
            )}
            <p className="rp-muted">
              {point
                ? "Ubicación marcada. "
                : "Sin ubicación no aparece en el mapa. "}
              <button
                type="button"
                className="rp-text-link"
                onClick={() => change(i, { mapOpen: !r.mapOpen })}
              >
                {r.mapOpen
                  ? "Ocultar mapa"
                  : point
                    ? "Mover en el mapa"
                    : "Marcar en el mapa"}
              </button>
              {point && (
                <>
                  {" · "}
                  <button
                    type="button"
                    className="rp-text-link"
                    onClick={() =>
                      change(i, { latitude: null, longitude: null })
                    }
                  >
                    Quitar ubicación
                  </button>
                </>
              )}
              {" · "}
              <button
                type="button"
                className="rp-text-link"
                onClick={() =>
                  setRows((list) => list.filter((_, j) => j !== i))
                }
              >
                Quitar sucursal {n}
              </button>
            </p>
          </div>
        );
      })}
      {rows.length < MAX && (
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            setRows((list) => [
              ...list,
              {
                label: null,
                address: "",
                latitude: null,
                longitude: null,
                mapOpen: false,
              },
            ])
          }
        >
          Agregar sucursal
        </Button>
      )}
    </fieldset>
  );
}
