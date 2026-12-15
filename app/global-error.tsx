"use client";

import "./globals.css";
import StatusPage from "@/components/site/StatusPage";
import { Cta, CtaButton } from "@/components/site/ui";

// Last resort, when the root layout itself fails: it replaces the whole
// document, so it brings its own <html>, <body>, styles and title.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="es">
      <body>
        <title>Algo salió mal · RidePerks</title>
        <StatusPage
          title="Algo salió mal."
          text="No pudimos cargar RidePerks. Revisa tu conexión e intenta de nuevo en un momento."
        >
          <CtaButton onClick={retry}>Volver a intentar</CtaButton>
          <Cta href="/" tone="light">
            Ir al inicio
          </Cta>
        </StatusPage>
      </body>
    </html>
  );
}
