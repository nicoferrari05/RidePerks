import Link from "next/link";
import { resolveSupport } from "@/lib/platform/support-actions";
import { removeSupport } from "@/lib/platform/admin-cleanup-actions";
import { chatLink, firstName } from "@/lib/platform/admin-text";
import type { SupportRow } from "@/lib/platform/admin-queue";
import { ConfirmButton, QuickButton } from "./Dialogs";

const TOPICS: Record<string, string> = {
  benefit: "Beneficio",
  account: "Cuenta",
  privacy: "Datos personales",
  delete: "Pide eliminar su cuenta",
  suggest: "Pide un comercio",
};

export function SupportList({ list, open }: { list: SupportRow[]; open: boolean }) {
  return (
    <ul className="rp-admin-queue">
      {list.map((r) => {
        const name = r.contact?.closed_at
          ? "Cuenta eliminada"
          : r.contact?.full_name || "Cuenta sin nombre";
        const chat = chatLink(
          r.contact?.phone,
          "Hola " + firstName(r.contact?.full_name) + ", te escribimos de RidePerks por tu mensaje.",
        );
        return (
          <li key={r.id} className="rp-admin-request plain">
            <div className="rp-admin-request-text">
              <h2>
                <Link href={"/admin/accounts/" + r.driver_id}>{name}</Link>
              </h2>
              <p>
                {TOPICS[r.topic] || r.topic} · {r.since}
              </p>
              <p className="rp-admin-message">{r.message}</p>
              {chat && (
                <p>
                  <a href={chat} target="_blank" rel="noopener noreferrer">
                    WhatsApp {r.contact?.phone}
                  </a>
                </p>
              )}
            </div>
            <div className="rp-admin-answers">
              <QuickButton
                action={resolveSupport}
                fields={{ id: r.id, ...(open ? {} : { reopen: "true" }) }}
                label={open ? "Marcar atendido" : "Volver a abrir"}
                look={{ variant: open ? "default" : "secondary", size: "md" }}
              />
              <ConfirmButton
                action={removeSupport}
                fields={{ id: r.id }}
                label="Eliminar"
                title="¿Eliminar este mensaje?"
                text="Se borra de la lista para siempre. La cuenta no cambia."
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
