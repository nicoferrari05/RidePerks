import { redirect } from "next/navigation";
import { listHref } from "@/lib/platform/admin-params";

// Until December 21, 2026 the five lists were tabs of this address. Saved
// links, emails and the installed icon still open it.
const MOVED: Record<string, string> = {
  verifications: "/admin/verifications",
  support: "/admin/support",
  drivers: "/admin/accounts",
  businesses: "/admin/businesses",
  benefits: "/admin/benefits",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { tab, ...rest } = await searchParams;
  const kept = Object.fromEntries(
    Object.entries(rest).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
  );
  redirect(listHref(MOVED[String(tab)] || MOVED.verifications, kept));
}
