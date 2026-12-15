"use client";
import Link from "next/link";
import PlatformStatus from "@/components/platform/PlatformStatus";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import "../platform.css";

// An unexpected error in the admin, in the platform's style (the admin's
// own frame isn't there, since the page that failed renders it).
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="rp-app">
      <main id="main" className="rp-main">
        <PlatformStatus
          title="No pudimos cargar esta página."
          text="Comprueba tu conexión e intenta nuevamente. Si vuelve a pasar, abre Plataforma y entra de nuevo."
        >
          <Button size="lg" onClick={retry}>
            Volver a intentar
          </Button>
          <Link href="/admin/platform" className={buttonVariants({ variant: "secondary", size: "lg" })}>
            Ir a Plataforma
          </Link>
        </PlatformStatus>
      </main>
    </div>
  );
}
