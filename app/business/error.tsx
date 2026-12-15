"use client";
import PlatformStatus from "@/components/platform/PlatformStatus";
import { Button } from "@/components/ui/button";
import "../platform.css";

// Covers the whole business area, outside its layout, so it brings the
// platform frame itself.
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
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
