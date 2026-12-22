import { headers } from "next/headers";
import { requireAdmin } from "@/lib/platform/data";
import { loadPending } from "@/lib/platform/admin-pending";
import PlatformThemeScript from "@/components/platform/ThemeScript";
import { AdminNav, AdminSections } from "@/components/platform/AdminNav";
import "@/app/platform.css";
import "../admin.css";

// The frame of every signed-in /admin page (December 21, 2026): a side menu on
// computers, tabs at the bottom on phones. As a layout it stays on screen
// while pages change, so moving around never waits for it, and its numbers
// stream in without holding the page back.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const pending = loadPending();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <div className="rp-app rp-admin-frame">
      <PlatformThemeScript nonce={nonce} />
      <a className="rp-skip" href="#main">
        Saltar al contenido
      </a>
      <AdminNav pending={pending} />
      <main id="main" className="rp-main wide rp-stack">
        <AdminSections pending={pending} />
        {children}
      </main>
    </div>
  );
}
