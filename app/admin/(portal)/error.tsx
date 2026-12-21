"use client";
import { useReportError } from "@/lib/report-error";
import PlatformStatus from "@/components/platform/PlatformStatus";
import { Button } from "@/components/ui/button";

// One screen failed: the menu stays, so any other is one tap away.
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useReportError(error);
  return (
    <PlatformStatus
      title="No pudimos cargar esta pantalla."
      text="Comprueba tu conexión e intenta nuevamente."
    >
      <Button size="lg" onClick={retry}>
        Volver a intentar
      </Button>
    </PlatformStatus>
  );
}
