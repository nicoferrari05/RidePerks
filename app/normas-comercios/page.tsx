import Link from "next/link";
import { Logo } from "@/components/platform/ui";
import {
  COMPLIANCE_DATE,
  COMPLIANCE_RULES,
  COMPLIANCE_VERSION,
} from "@/lib/platform/compliance";
import { LEGAL_ENTITY } from "@/lib/platform/legal";
import { publicPage } from "@/lib/share";
import "../platform.css";

// Public page with the rules every business accepts before a benefit goes
// out (lib/platform/compliance.ts; the checkbox in the benefit form links
// here). The signed merchant agreement lists the same rules (cláusula SEXTA).

const title = "Normas de cumplimiento para comercios · RidePerks";
const description =
  "Las reglas que cada comercio afiliado a RidePerks acepta al publicar un beneficio para conductores.";
export const metadata = {
  title,
  description,
  ...publicPage("/normas-comercios", title, description),
};

export default function Page() {
  return (
    <div className="rp-app">
      <main className="rp-main rp-stack rp-legal max-w-3xl">
        <Logo />
        <h1>Normas de cumplimiento para comercios</h1>
        <p className="rp-muted">
          Cada comercio afiliado a RidePerks firma un Contrato de Afiliación de Comercios con {LEGAL_ENTITY}{" "}
          Estas normas son parte de ese contrato (cláusulas Segunda y Tercera), y el comercio las vuelve a aceptar cada vez que
          envía un beneficio nuevo o un cambio para publicarlo. Así cada conductor recibe lo que se le prometió.
        </p>
        <p className="rp-muted">
          Versión {COMPLIANCE_VERSION}, vigente desde el {COMPLIANCE_DATE}.
        </p>
        <ol className="rp-stack" style={{ gap: 18, listStyle: "none", padding: 0 }}>
          {COMPLIANCE_RULES.map((rule, i) => (
            <li key={rule.title} className="rp-stack" style={{ gap: 6 }}>
              <h2>
                {i + 1}. {rule.title}
              </h2>
              <p className="rp-muted">{rule.text}</p>
            </li>
          ))}
        </ol>
        <p className="rp-muted">
          ¿Dudas? Escríbenos a{" "}
          <a className="rp-text-link" href="mailto:soporte@rideperks.app">
            soporte@rideperks.app
          </a>
          . Lee también los{" "}
          <Link className="rp-text-link" href="/terminos">
            términos de uso
          </Link>{" "}
          y la{" "}
          <Link className="rp-text-link" href="/privacidad">
            política de privacidad
          </Link>
          .
        </p>
      </main>
    </div>
  );
}
