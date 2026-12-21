import { redirect } from "next/navigation";

// The admin opens on what waits for it.
export default function AdminPage() {
  redirect("/admin/verifications");
}
