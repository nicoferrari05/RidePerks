"use client";
import { Children, useState } from "react";

/** A long list's first rows, and the rest on request. */
export function MoreRows({ first = 5, children }: { first?: number; children: React.ReactNode }) {
  const [all, setAll] = useState(false);
  const rows = Children.toArray(children);
  const rest = rows.length - first;
  // One hidden row isn't worth a button.
  const whole = all || rest < 2;
  return (
    <div className="rp-list">
      {whole ? rows : rows.slice(0, first)}
      {!whole && (
        <button type="button" className="rp-admin-more-rows" onClick={() => setAll(true)}>
          Ver {rest} más
        </button>
      )}
    </div>
  );
}
