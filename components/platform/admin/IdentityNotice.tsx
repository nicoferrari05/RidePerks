import Link from "next/link";

/**
 * Approvals, manual credits, announcements, expenses and access changes are
 * recorded under a person: said before trying, only when it's missing.
 */
export function IdentityNotice({ what }: { what: string }) {
  return (
    <p className="rp-admin-warning">
      Para {what} falta vincular tu cuenta personal.{" "}
      <Link href="/admin/more#identidad" className="rp-text-link">
        Vincularla
      </Link>
    </p>
  );
}
