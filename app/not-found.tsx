import type { Metadata } from "next";
import StatusPage from "@/components/site/StatusPage";
import { Cta } from "@/components/site/ui";

export const metadata: Metadata = {
  title: "Página no encontrada · RidePerks",
  robots: { index: false, follow: false },
};

// Any address that doesn't exist (and notFound() outside the signed-in
// areas, which have their own). Next's default was a black English page.
export default function NotFound() {
  return (
    <StatusPage
      title="No encontramos esta página."
      text="Puede que el enlace esté mal escrito o que la página ya no exista."
    >
      <Cta href="/">Ir al inicio</Cta>
      <Cta href="/login" tone="light">
        Iniciar sesión
      </Cta>
    </StatusPage>
  );
}
