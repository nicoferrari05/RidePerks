export { loadBusinessBenefits } from "@/lib/platform/business-screens";
import {
  REQUEST_LABEL,
  type BenefitRequest,
} from "@/lib/platform/business-screens";
import {
  CancelBenefitRequest,
  MerchantBenefitActions,
  MerchantBenefitForm,
} from "./MerchantForms";
import type { Benefit } from "@/lib/platform/types";

type Revision = {
  id: string;
  benefit_id: string | null;
  status: "draft" | "pending" | "returned";
  review_notes: string | null;
  payload: NonNullable<
    React.ComponentProps<typeof MerchantBenefitForm>["payload"]
  > & { title: string };
};

function statusLabel(b: Benefit, today: string) {
  if (b.valid_until && b.valid_until < today) return ["Expirado", ""];
  if (b.admin_paused) return ["Pausado por RidePerks", "pending"];
  if (!b.is_active) return ["Pausado", "pending"];
  if (b.valid_from && b.valid_from > today) return ["Próximamente", ""];
  return ["Activo", "good"];
}

export default function BusinessBenefits({
  benefits,
  revisions,
  requests = [],
}: {
  benefits: Benefit[];
  revisions: Revision[];
  requests?: BenefitRequest[];
}) {
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Panama",
  });
  return (
    <div className="rp-stack">
      <div className="rp-heading">
        <div>
          <h1>Beneficios</h1>
          <p className="rp-muted">
            RidePerks aprueba cada beneficio nuevo, cada cambio al descuento o
            sus condiciones, y cada pausa o eliminación. El nombre y la
            descripción los cambias al instante.
          </p>
        </div>
      </div>
      <section className="rp-menu">
        <details>
          <summary>Crear un beneficio</summary>
          <MerchantBenefitForm />
        </details>
      </section>
      {revisions.map((r) => (
        <article className="rp-panel rp-stack tight" key={r.id}>
          <span
            className={"rp-badge " + (r.status === "returned" ? "pending" : "")}
          >
            {r.status === "pending"
              ? "En revisión"
              : r.status === "returned"
                ? "Requiere corrección"
                : "Borrador"}
          </span>
          <h2>{r.payload.title}</h2>
          {r.review_notes && <p className="rp-muted">{r.review_notes}</p>}
          {r.status !== "pending" && (
            <details>
              <summary>Editar propuesta</summary>
              <MerchantBenefitForm
                revisionId={r.id}
                benefitId={r.benefit_id || ""}
                payload={r.payload}
              />
            </details>
          )}
        </article>
      ))}
      {benefits.map((b) => {
        const [label, tone] = statusLabel(b, today);
        const revision = revisions.some((r) => r.benefit_id === b.id);
        const request = requests.find((r) => r.benefit_id === b.id);
        return (
          <article className="rp-panel rp-stack tight" key={b.id}>
            <span className={"rp-badge " + tone}>{label}</span>
            <h2>{b.discount_label}</h2>
            <p className="rp-muted">{b.title}</p>
            {request ? (
              <>
                <p className="rp-muted">
                  <strong>{REQUEST_LABEL[request.action]}.</strong>{" "}
                  {request.action === "resume"
                    ? "Se verá cuando RidePerks lo apruebe."
                    : "Hasta que RidePerks la apruebe, el beneficio sigue publicado."}
                </p>
                <CancelBenefitRequest id={request.id} />
              </>
            ) : b.admin_paused ? (
              <p className="rp-muted">
                Para reactivarlo, escríbenos desde Cuenta → Ayuda.
              </p>
            ) : (
              <MerchantBenefitActions id={b.id} active={b.is_active} />
            )}
            {!revision && (
              <details>
                <summary>Editar</summary>
                <MerchantBenefitForm benefitId={b.id} payload={b} />
              </details>
            )}
          </article>
        );
      })}
      {!benefits.length && !revisions.length && (
        <p className="rp-muted">
          Todavía no tienes beneficios. Crea el primero arriba.
        </p>
      )}
    </div>
  );
}
