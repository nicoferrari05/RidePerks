import Link from "next/link";
import {
  reviewBenefit,
  reviewBenefitRequest,
  reviewBusinessChange,
} from "@/lib/platform/access-actions";
import type { BenefitProposal, BenefitRequest, BusinessChange } from "@/lib/platform/admin-queue";
import { savingsSummary } from "@/lib/platform/savings";
import { categories, dateLabel } from "@/lib/platform/types";
import { NoteButton, QuickButton } from "./Dialogs";

// Admin → Revisiones: what the businesses sent, each as one card. A change
// shows only what changes, the old value crossed out next to the new one.

const REQUEST = {
  pause: "Pide pausar",
  resume: "Pide reactivar",
  remove: "Pide eliminar",
} as const;

const category = (value: unknown) =>
  categories[String(value) as keyof typeof categories] || String(value || "Sin categoría");
const day = (value: unknown) =>
  value ? dateLabel(String(value).slice(0, 10) + "T12:00:00-05:00") : "Sin fecha";
const words = (value: unknown) => String(value ?? "").trim() || "Vacío";

/** One line of a proposal. `before` is there only when it changes something. */
type Line = { label: string; now: string; before?: string };

function benefitLines(r: BenefitProposal): Line[] {
  const next = r.payload;
  const live = r.rp_benefits;
  const all: [string, (v: typeof next) => string][] = [
    ["Nombre", (v) => words(v.title)],
    ["Descuento", (v) => words(v.discount_label)],
    ["Descripción", (v) => words(v.description)],
    ["Condiciones", (v) => words(v.terms)],
    ["Categoría", (v) => category(v.category)],
    ["Ahorro", (v) => savingsSummary(v)],
    ["Al mes", (v) => (v.monthly_limit ? "Máximo " + v.monthly_limit : "Sin límite")],
    ["Desde", (v) => day(v.valid_from)],
    ["Hasta", (v) => day(v.valid_until)],
  ];
  if (live)
    return all
      .map(([label, read]) => ({ label, now: read(next), before: read(live) }))
      .filter((line) => line.now !== line.before);
  // A new one: everything it says, without its empty fields.
  return all
    .slice(2)
    .map(([label, read]) => ({ label, now: read(next) }))
    .filter((line) => !["Vacío", "Sin fecha"].includes(line.now));
}

function Lines({ lines }: { lines: Line[] }) {
  return (
    <dl className="rp-admin-changes">
      {lines.map((line) => (
        <div key={line.label}>
          <dt>{line.label}</dt>
          <dd>
            {line.before !== undefined && <del>{line.before}</del>}
            <span>{line.now}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Card({
  what,
  business,
  title,
  date,
  children,
  answers,
}: {
  what: string;
  business: { id: string; name: string };
  title: string;
  date: string;
  children?: React.ReactNode;
  answers: React.ReactNode;
}) {
  return (
    <li className="rp-admin-request plain">
      <div className="rp-admin-request-text">
        <p>
          {what} · <Link href={"/admin/businesses/" + business.id}>{business.name}</Link> ·{" "}
          {dateLabel(date)}
        </p>
        <h2>{title}</h2>
        {children}
      </div>
      <div className="rp-admin-answers">{answers}</div>
    </li>
  );
}

export function ReviewList({
  requests,
  changes,
  benefits,
}: {
  requests: BenefitRequest[];
  changes: BusinessChange[];
  benefits: BenefitProposal[];
}) {
  return (
    <ul className="rp-admin-queue">
      {requests.map((r) => (
        <Card
          key={r.id}
          what={REQUEST[r.action]}
          business={{ id: r.business_id, name: r.rp_businesses.name }}
          title={r.benefit_title}
          date={r.created_at}
          answers={
            <>
              <QuickButton
                action={reviewBenefitRequest}
                fields={{ id: r.id, decision: "approve", notes: "" }}
                label="Aprobar"
              />
              <NoteButton
                action={reviewBenefitRequest}
                fields={{ id: r.id, decision: "reject" }}
                label="No aprobar"
                title="¿Por qué no se aprueba?"
                field="Motivo para el comercio"
              />
            </>
          }
        >
          <p>
            {r.rp_benefits?.admin_paused ? "Lo pausó RidePerks. " : ""}
            Sigue como está hasta que respondas (10 días hábiles por contrato).
          </p>
        </Card>
      ))}
      {changes.map((c) => {
        const now = c.rp_businesses;
        const lines: Line[] = [
          { label: "Nombre", now: c.payload.name, before: now.name },
          { label: "Dirección", now: c.payload.address, before: now.address },
          {
            label: "Categoría",
            now: category(c.payload.category),
            before: category(now.category),
          },
        ].filter((line) => line.now !== line.before);
        return (
          <Card
            key={c.id}
            what="Cambio de datos"
            business={{ id: c.business_id, name: now.name }}
            title={c.payload.name}
            date={c.created_at}
            answers={
              <>
                <QuickButton
                  action={reviewBusinessChange}
                  fields={{ id: c.id, decision: "approve", notes: "" }}
                  label="Aprobar"
                />
                <NoteButton
                  action={reviewBusinessChange}
                  fields={{ id: c.id, decision: "return" }}
                  label="Devolver"
                  title="¿Qué debe corregir?"
                  field="Mensaje para el comercio"
                />
              </>
            }
          >
            <Lines lines={lines} />
          </Card>
        );
      })}
      {benefits.map((r) => (
        <Card
          key={r.id}
          what={r.benefit_id ? "Cambio de beneficio" : "Beneficio nuevo"}
          business={{ id: r.business_id, name: r.rp_businesses.name }}
          title={
            r.rp_benefits
              ? words(r.rp_benefits.title)
              : words(r.payload.discount_label) + " · " + words(r.payload.title)
          }
          date={r.created_at}
          answers={
            <>
              <QuickButton
                action={reviewBenefit}
                fields={{ id: r.id, decision: "approve", notes: "" }}
                label="Aprobar"
              />
              <NoteButton
                action={reviewBenefit}
                fields={{ id: r.id, decision: "return" }}
                label="Devolver"
                title="¿Qué debe corregir?"
                field="Mensaje para el comercio"
              />
            </>
          }
        >
          <Lines lines={benefitLines(r)} />
        </Card>
      ))}
    </ul>
  );
}
