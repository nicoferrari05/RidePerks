import Link from "next/link";
import AdminShell from "@/components/platform/AdminShell";
import PlatformStatus from "@/components/platform/PlatformStatus";
import { buttonVariants } from "@/components/ui/button-variants";

// A business, benefit or account page whose id doesn't exist (deleted, or
// a mistyped link). Lists live in Plataforma's tiles.
export default function NotFound() {
  return (
    <AdminShell>
      <PlatformStatus
        title="No encontramos esta página."
        text="Puede que se haya borrado o que el enlace esté mal escrito. Las listas de comercios, beneficios y cuentas están en Plataforma."
      >
        <Link href="/admin/platform" className={buttonVariants({ size: "lg" })}>
          Ir a Plataforma
        </Link>
      </PlatformStatus>
    </AdminShell>
  );
}
