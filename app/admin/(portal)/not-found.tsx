import Link from "next/link";
import PlatformStatus from "@/components/platform/PlatformStatus";
import { buttonVariants } from "@/components/ui/button-variants";

// A business, benefit or account whose id doesn't exist (deleted, or a
// mistyped link).
export default function NotFound() {
  return (
    <PlatformStatus
      title="No encontramos esta página."
      text="Puede que se haya eliminado o que el enlace esté mal escrito."
    >
      <Link href="/admin/verifications" className={buttonVariants({ size: "lg" })}>
        Ir al inicio
      </Link>
    </PlatformStatus>
  );
}
