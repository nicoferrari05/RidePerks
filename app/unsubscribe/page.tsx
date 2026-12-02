import Link from "next/link";
import { Logo } from "@/components/platform/ui";
import { checkUnsubscribe } from "@/lib/unsubscribe";
import { buttonVariants } from "@/components/ui/button-variants";
import "../platform.css";

// From the monthly summary email: confirm before turning it off, so a link
// scanner opening the page doesn't unsubscribe anyone.
export const metadata = {
  title: "Resumen mensual · RidePerks",
  robots: { index: false, follow: false },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ u?: string; t?: string; done?: string }>;
}) {
  const { u, t, done } = await searchParams;
  const valid = checkUnsubscribe(u, t);
  return (
    <div className="rp-app">
      <main className="rp-main rp-stack max-w-xl">
        <Logo />
        {done ? (
          <>
            <h1>Listo</h1>
            <p className="rp-muted">
              Ya no te enviaremos el resumen mensual. Puedes volver a activarlo
              en Cuenta, dentro de RidePerks.
            </p>
          </>
        ) : valid ? (
          <>
            <h1>¿Dejar de recibir el resumen mensual?</h1>
            <p className="rp-muted">
              Es el correo que te enviamos una vez al mes con lo que ahorraron
              los miembros de RidePerks. Los correos de tu cuenta (pagos y
              verificación) seguirán llegando.
            </p>
            <form method="post" action="/api/email/unsubscribe">
              <input type="hidden" name="u" value={u} />
              <input type="hidden" name="t" value={t} />
              <button className={buttonVariants({ size: "lg", className: "w-full" })} type="submit">
                Dejar de recibirlo
              </button>
            </form>
          </>
        ) : (
          <>
            <h1>Este enlace no es válido</h1>
            <p className="rp-muted">
              Puedes desactivar el resumen mensual en Cuenta, dentro de
              RidePerks.
            </p>
          </>
        )}
        <Link href="/" className="rp-text-link">
          Ir a RidePerks
        </Link>
      </main>
    </div>
  );
}
