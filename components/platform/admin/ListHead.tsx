import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function BackLink({
  href,
  label,
  phoneOnly,
}: {
  href: string;
  label: string;
  /** The side menu already leads there on a computer. */
  phoneOnly?: boolean;
}) {
  return (
    <Link href={href} className={"rp-admin-back" + (phoneOnly ? " phone-only" : "")}>
      <ArrowLeft size={18} aria-hidden="true" />
      {label}
    </Link>
  );
}

/** A section's title, with its one action on the right. */
export function ListHead({
  title,
  more,
  children,
}: {
  title: string;
  /** Lives under Más on a phone, so it needs a way back there. */
  more?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <>
      {more && <BackLink href="/admin/more" label="Más" phoneOnly />}
      <header className="rp-admin-title">
        <h1>{title}</h1>
        {children}
      </header>
    </>
  );
}
