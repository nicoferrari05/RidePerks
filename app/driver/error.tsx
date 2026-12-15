"use client";
import PlatformStatus from "@/components/platform/PlatformStatus";
import { Button } from "@/components/ui/button";

// retry() loads the page again from the server (reset() only re-rendered it).
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <PlatformStatus
      title="No pudimos cargar esta página."
      text="Comprueba tu conexión e intenta nuevamente. Tus datos siguen guardados."
    >
      <Button size="lg" onClick={retry}>
        Volver a intentar
      </Button>
    </PlatformStatus>
  );
}
