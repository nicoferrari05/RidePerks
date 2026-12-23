"use client";
import { Suspense, use, useState } from "react";
import { Button } from "@/components/ui/button";
import { Said } from "@/components/platform/admin/status";
import type { OwnerAccount } from "@/lib/platform/admin-catalog";
import { addOwner, removeOwner } from "@/lib/platform/admin-owner-actions";
import { dateLabel } from "@/lib/platform/types";
import { ConfirmButton, useAnnounced } from "./Dialogs";

// The people who run a business. As many as it needs, all with the same
// rights: scan, statistics, benefits, business details and staff.

type Owner = { id: string; name: string; phone: string | null };

function Email({ id, accounts }: { id: string; accounts: Promise<OwnerAccount[]> }) {
  return use(accounts).find((a) => a.id === id)?.email || "Correo no disponible";
}

export function Owners({
  id,
  shop,
  owners,
  accounts,
}: {
  id: string;
  shop: string;
  owners: Owner[];
  accounts: Promise<OwnerAccount[]>;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <>
      {owners.length > 0 && (
        <ul className="rp-admin-people">
          {owners.map((o) => (
            <li key={o.id}>
              <span>
                <strong>{o.name || "Sin nombre"}</strong>
                <span>
                  <Suspense fallback="Cargando correo…">
                    <Email id={o.id} accounts={accounts} />
                  </Suspense>
                </span>
                {o.phone && <span>{o.phone}</span>}
              </span>
              <ConfirmButton
                action={removeOwner}
                fields={{ id, user_id: o.id }}
                label="Quitar"
                title={"¿Quitar a " + (o.name || "esta persona") + "?"}
                text={
                  "Ya no podrá ver ni cambiar " +
                  shop +
                  ". Su cuenta no se borra" +
                  (owners.length === 1 ? " y el comercio queda sin responsable." : ".")
                }
                confirm="Quitar"
              />
            </li>
          ))}
        </ul>
      )}
      {adding || !owners.length ? (
        <Suspense fallback={<p className="rp-muted">Cargando cuentas…</p>}>
          <AddOwner
            id={id}
            taken={owners.map((o) => o.id)}
            accounts={accounts}
            onDone={() => setAdding(false)}
          />
        </Suspense>
      ) : (
        <Button
          type="button"
          variant="secondary"
          size="md"
          className="self-start"
          onClick={() => setAdding(true)}
        >
          Agregar otro responsable
        </Button>
      )}
    </>
  );
}

/**
 * The name and phone are whatever the person typed at sign-up, so anyone
 * could call themselves "Auto Centro": it shows the account's email and
 * sign-up date, and asks to confirm it with the business first.
 */
function AddOwner({
  id,
  taken,
  accounts: loading,
  onDone,
}: {
  id: string;
  taken: string[];
  accounts: Promise<OwnerAccount[]>;
  onDone: () => void;
}) {
  const accounts = use(loading).filter((a) => !taken.includes(a.id));
  const [picked, setPicked] = useState("");
  const [state, action, pending] = useAnnounced(addOwner, () => {
    setPicked("");
    onDone();
  });
  const account = accounts.find((a) => a.id === picked);
  if (!accounts.length)
    return (
      <p className="rp-muted">
        No hay más cuentas de comercio. La persona crea la suya en la app RidePerks Comercios o en
        rideperks.app, y luego la eliges aquí.
      </p>
    );
  return (
    <form action={action} className="rp-form">
      <input type="hidden" name="id" value={id} />
      <div className="rp-field">
        <label htmlFor="owner_account">Cuenta del responsable</label>
        <select
          id="owner_account"
          name="user_id"
          required
          value={picked}
          onChange={(e) => setPicked(e.target.value)}
        >
          <option value="">Elige una cuenta</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.full_name || "Sin nombre"}
              {a.email ? " · " + a.email : ""}
            </option>
          ))}
        </select>
        <p className="rp-admin-hint">
          ¿No aparece? Primero crea su cuenta en la app RidePerks Comercios o en rideperks.app.
        </p>
      </div>
      {account && (
        <>
          <dl className="rp-admin-owner">
            <div>
              <dt>Correo</dt>
              <dd>{account.email || "No disponible"}</dd>
            </div>
            <div>
              <dt>Teléfono</dt>
              <dd>{account.phone || "Sin teléfono"}</dd>
            </div>
            <div>
              <dt>Se registró</dt>
              <dd>{dateLabel(account.created_at)}</dd>
            </div>
            {account.runs.length > 0 && (
              <div>
                <dt>Ya maneja</dt>
                <dd>{account.runs.join(", ")}</dd>
              </div>
            )}
          </dl>
          <label className="rp-check" key={picked}>
            <input type="checkbox" name="owner_confirmed" value={picked} required />
            <span>
              Confirmé con el comercio, por el teléfono de su contrato, que este correo es suyo. Esta
              cuenta podrá ver sus usos y cambiar sus beneficios.
            </span>
          </label>
        </>
      )}
      <Said state={state} />
      <Button type="submit" size="lg" loading={pending} disabled={!account}>
        Agregar responsable
      </Button>
    </form>
  );
}
