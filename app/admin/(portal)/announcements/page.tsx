import { requireAdmin } from "@/lib/platform/data";
import { adminIdentity } from "@/lib/platform/admin-identity";
import { removeAnnouncement } from "@/lib/platform/admin-cleanup-actions";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { AnnouncementForm } from "@/components/platform/admin/AnnouncementForm";
import { ConfirmButton } from "@/components/platform/admin/Dialogs";
import { IdentityNotice } from "@/components/platform/admin/IdentityNotice";
import { ListHead } from "@/components/platform/admin/ListHead";
import { dateLabel } from "@/lib/platform/types";

export const metadata = {
  title: "Anuncios · RidePerks Admin",
  robots: { index: false, follow: false },
};
const audiences: Record<string, string> = {
  drivers: "Conductores",
  businesses: "Comercios",
  all: "Todos",
};

export default async function Page() {
  await requireAdmin();
  const db = getSupabaseAdmin();
  const people = async (role: string) => {
    const { count } = await db
      .from("rp_profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", role)
      .is("closed_at", null);
    return count || 0;
  };
  const [sent, identity, drivers, businesses] = await Promise.all([
    db
      .from("rp_announcements")
      .select(
        "id,title,body,audience,recipients,created_at,rp_admin_users(rp_profiles(full_name))",
      )
      .order("created_at", { ascending: false })
      .limit(20),
    adminIdentity(),
    people("driver"),
    people("business"),
  ]);
  if (sent.error) throw new Error("No pudimos cargar los anuncios.");
  return (
    <section className="rp-stack">
      <div className="rp-stack tight">
        <ListHead title="Anuncios" more />
        {!identity.linked && <IdentityNotice what="enviar anuncios" />}
        <div className="rp-panel">
          <AnnouncementForm people={{ drivers, businesses, all: drivers + businesses }} />
        </div>
      </div>
      {sent.data.length > 0 && (
        <div className="rp-stack tight">
          <h2>Enviados</h2>
          <ul className="rp-admin-queue">
            {sent.data.map((a) => (
              <li className="rp-admin-request plain" key={a.id}>
                <div className="rp-admin-request-text">
                  <p>
                    {audiences[a.audience]} ({a.recipients}) · {dateLabel(a.created_at)} ·{" "}
                    {(
                      a.rp_admin_users as unknown as {
                        rp_profiles: { full_name: string } | null;
                      } | null
                    )?.rp_profiles?.full_name || "Administrador"}
                  </p>
                  <h3>{a.title}</h3>
                  <p className="rp-admin-message">{a.body}</p>
                </div>
                <div className="rp-admin-answers">
                  <ConfirmButton
                    action={removeAnnouncement}
                    fields={{ id: a.id }}
                    label="Eliminar"
                    title="¿Eliminar este anuncio?"
                    text="Desaparece de las notificaciones de todos. El aviso que ya sonó en un teléfono no se puede retirar."
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
