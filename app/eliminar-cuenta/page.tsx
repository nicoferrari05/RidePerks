import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/platform/ui";
import { publicPage } from "@/lib/share";
import "../platform.css";

// Public page (no sign-in) that explains how to delete a RidePerks account.
// Google Play asks for a web link where anyone can learn how to delete their
// account and its data, even without the app installed. The deletion itself
// happens in Cuenta → Eliminar mi cuenta (/account/delete on the web,
// settings/delete in the app), or by email when the person can't sign in.
//
// Noindex since December 20, 2026 (the user's request): Google showed it
// among the results for "rideperks". Play only needs the link to open, so
// the page stays public and linked from the footer and the privacy policy,
// but out of search results and the sitemap. Keep it allowed in robots.ts:
// Google has to crawl it to read the noindex.

const title = "Eliminar tu cuenta · RidePerks";
const description =
  "Cómo eliminar tu cuenta de RidePerks desde la app o la web, o pedirlo por correo, y qué datos borramos.";
export const metadata = {
  title,
  description,
  ...publicPage("/eliminar-cuenta", title, description),
  robots: { index: false, follow: true },
};

const SUPPORT_EMAIL = "soporte@rideperks.app";
const MAILTO = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Eliminar mi cuenta de RidePerks")}`;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rp-stack" style={{ gap: 10 }}>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="rp-muted flex list-decimal flex-col gap-2 pl-5">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ol>
  );
}

function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="rp-muted flex list-disc flex-col gap-2 pl-5">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

export default function Page() {
  return (
    <div className="rp-app">
      <main className="rp-main rp-stack rp-legal max-w-3xl">
        <Logo />
        <h1>Eliminar tu cuenta de RidePerks</h1>
        <p className="rp-muted">
          Puedes eliminar tu cuenta cuando quieras, seas conductor o comercio. Al eliminarla se cierra de inmediato y
          borramos tus datos personales. No se puede deshacer.
        </p>

        <section className="rp-stack">
          <Section title="Desde la app de RidePerks">
            <Steps
              items={[
                "Abre la app e inicia sesión.",
                <>
                  Entra en <strong>Cuenta</strong> y toca <strong>Eliminar mi cuenta</strong>.
                </>,
                "Escribe tu contraseña, confirma que entiendes lo que pasa y vuelve a confirmar.",
              ]}
            />
          </Section>

          <Section title="Desde la web">
            <Steps
              items={[
                <>
                  Inicia sesión en{" "}
                  <Link className="rp-text-link" href="/login">
                    rideperks.app
                  </Link>
                  .
                </>,
                <>
                  Entra en <strong>Cuenta</strong> y elige <strong>Eliminar mi cuenta</strong>, o ve directo a{" "}
                  <Link className="rp-text-link" href="/account/delete">
                    Eliminar cuenta
                  </Link>
                  .
                </>,
                "Escribe tu contraseña y confirma.",
              ]}
            />
          </Section>

          <Section title="Si no puedes entrar a tu cuenta">
            <p className="rp-muted">
              Escríbenos a{" "}
              <a className="rp-text-link" href={MAILTO}>
                {SUPPORT_EMAIL}
              </a>{" "}
              desde el correo con el que creaste la cuenta, con el asunto «Eliminar mi cuenta de RidePerks». Para
              proteger tu cuenta, solo atendemos la solicitud si viene de ese correo; si hace falta, te pediremos que lo
              confirmes. Te avisamos por correo cuando la cuenta quede cerrada. También puedes recuperar tu contraseña
              en{" "}
              <Link className="rp-text-link" href="/recover">
                Olvidé mi contraseña
              </Link>{" "}
              y eliminarla desde tu cuenta.
            </p>
            <p className="rp-muted">
              Si solo quieres que borremos algunos datos sin cerrar tu cuenta, escríbenos al mismo correo o desde
              Ayuda en tu cuenta.
            </p>
          </Section>

          <Section title="Qué borramos">
            <List
              items={[
                "Tu nombre, correo, teléfono (WhatsApp) y la plataforma en la que trabajas.",
                "Las capturas de verificación que hayas subido.",
                "Tus favoritos, notificaciones, comentarios de calificaciones y mensajes de ayuda.",
                "Tu acceso: esa cuenta no se puede volver a abrir. Si quieres volver, puedes crear una nueva con el mismo correo; empieza de cero.",
              ]}
            />
          </Section>

          <Section title="Qué conservamos y por cuánto tiempo">
            <List
              items={[
                "El registro de usos de beneficios y de pagos, ya sin tu nombre, porque es parte de la contabilidad, de las estadísticas de los comercios y de la prevención de fraude. Los pagos y recibos se guardan el tiempo que exigen las normas contables y fiscales.",
                "Si alguna vez pagaste la membresía, una huella cifrada de tu correo y otra de tu teléfono, hasta 12 meses. No muestran esos datos ni están unidas a tu cuenta cerrada: solo sirven para saber, si vuelves con un código de invitación, que no es tu primera vez.",
              ]}
            />
            <p className="rp-muted">
              Una membresía activa no se reembolsa al eliminar la cuenta. Si administras un comercio, el comercio sigue
              publicado hasta que RidePerks lo pause: escríbenos si también quieres darlo de baja.
            </p>
          </Section>
        </section>
        <Link className="rp-text-link" href="/privacidad">
          Política de privacidad →
        </Link>
        <Link className="rp-text-link" href="/">
          Volver al inicio →
        </Link>
      </main>
    </div>
  );
}
