"use client";
import { useEffect, useState } from "react";
import { money } from "@/lib/platform/types";
import { MoreRows } from "./MoreRows";

// "Usos en vivo" on Admin → Métricas (#24): today's uses, refreshed every
// 10 seconds while the tab is visible (app/api/admin/live).

type Use = {
  id: string;
  benefit_title: string;
  business_name: string;
  savings_amount: number | null;
  purchase_amount: number | null;
  redeemed_via: "account" | "pin";
  redeemed_at: string;
};
type Live = { count: number; savings: number; recent: Use[]; at: string };

const time = new Intl.DateTimeFormat("es-PA", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Panama",
});

function ago(iso: string, now: number) {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "ahora";
  if (minutes < 60) return "hace " + minutes + " min";
  return time.format(new Date(iso));
}

export default function LiveUses() {
  const [live, setLive] = useState<Live | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/admin/live", { cache: "no-store" });
        if (!res.ok) throw new Error();
        const data = (await res.json()) as Live;
        if (active) {
          setLive(data);
          setFailed(false);
          setNow(Date.now());
        }
      } catch {
        if (active) setFailed(true);
      }
    };
    void load();
    const timer = setInterval(load, 10000);
    document.addEventListener("visibilitychange", load);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, []);

  return (
    <section className="rp-stack tight" aria-live="polite">
      <div className="rp-section-head">
        <h2>Usos en vivo</h2>
        <span className="rp-muted">
          {failed
            ? "Sin conexión, reintentando"
            : live
              ? "Hoy: " + live.count + (live.count === 1 ? " uso" : " usos") + " · " + money(live.savings)
              : "Cargando…"}
        </span>
      </div>
      {live && live.recent.length === 0 && (
        <p className="rp-muted">Todavía no hay usos hoy.</p>
      )}
      {live && live.recent.length > 0 && (
        <MoreRows first={4}>
          {live.recent.map((r) => (
            <div className="rp-list-row" key={r.id}>
              <div>
                <h3>{r.business_name}</h3>
                <p>
                  {r.benefit_title} · {ago(r.redeemed_at, now)}
                  {r.redeemed_via === "pin" ? " · con PIN" : ""}
                  {r.purchase_amount !== null
                    ? " · compra " + money(Number(r.purchase_amount))
                    : ""}
                </p>
              </div>
              <span className={"rp-amount" + (r.savings_amount === null ? " plain" : "")}>
                {r.savings_amount === null ? "Usado" : money(Number(r.savings_amount))}
              </span>
            </div>
          ))}
        </MoreRows>
      )}
    </section>
  );
}
