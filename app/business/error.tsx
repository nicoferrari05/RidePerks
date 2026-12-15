"use client";
import { useReportError } from "@/lib/report-error";
import PlatformStatus from "@/components/platform/PlatformStatus";
import { Button } from "@/components/ui/button";
import "../platform.css";

// Covers the whole business area, outside its layout, so it brings the
// platform frame itself.
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useReportError(error);
  return (
    <div className="rp-app">
      <main id="main" className="rp-main">
        <PlatformStatus
          title="No pudimos cargar el portal."
          text="Comprueba tu conexión e intenta nuevamente."
        >
          <Button size="lg" onClick={retry}>
            Volver a intentar
          </Button>
        </PlatformStatus>
      </main>
    </div>
  );
}
