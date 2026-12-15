import Link from "next/link";
import PlatformStatus from "@/components/platform/PlatformStatus";
import { buttonVariants } from "@/components/ui/button-variants";

// A benefit, receipt or page in the drivers' area that doesn't exist (or
// isn't published), shown inside the platform with its dock.
export default function NotFound() {
  return (
    <PlatformStatus
      title="No encontramos lo que buscabas."
      text="Puede que ya no esté disponible o que el enlace esté mal escrito."
    >
      <Link href="/driver" className={buttonVariants({ size: "lg" })}>
        Ir a Inicio
      </Link>
    </PlatformStatus>
  );
}
