"use client";

import { useReportError } from "@/lib/report-error";
import StatusPage from "@/components/site/StatusPage";
import { Cta, CtaButton } from "@/components/site/ui";

// An unexpected error on a public page or a sign-in screen (the driver,
// business and admin areas have their own, in the platform's style).
// retry() loads the page again from the server.
export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useReportError(error);
  return (
    <>
      <title>Algo salió mal · RidePerks</title>
      <StatusPage
        title="Algo salió mal."
        text="No pudimos cargar esta página. Revisa tu conexión e intenta de nuevo en un momento."
      >
        <CtaButton onClick={retry}>Volver a intentar</CtaButton>
        <Cta href="/" tone="light">
          Ir al inicio
        </Cta>
      </StatusPage>
    </>
  );
}
