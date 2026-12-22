// The words of "Olvidé mi contraseña", kept free of server imports so the
// tests can check them. lib/platform/recovery-email.ts sends it, and
// supabase/email-templates/recovery.html (Supabase's fallback) is this same
// email with Supabase's own link: tests/emails.test.mjs keeps them equal.
import { brandEmail } from "../email-layout.ts";

export function recoveryEmail(site: string, url: string) {
  const calm =
    "¿No fuiste tú? Ignora este correo: tu contraseña sigue igual. El enlace sirve una sola vez y vence pronto.";
  return {
    subject: "Cambia tu contraseña de RidePerks",
    text: "Recibimos una solicitud para cambiar la contraseña de tu cuenta de RidePerks. Elige una nueva aquí:\n" + url + "\n\n" + calm,
    html: brandEmail({
      site,
      preheader: "Abre el enlace y elige una nueva contraseña.",
      title: "Elige una nueva contraseña.",
      blocks: [{ kind: "text", text: "Recibimos una solicitud para cambiar la contraseña de tu cuenta." }],
      action: { label: "Cambiar mi contraseña", url },
      footnote: calm,
    }),
  };
}
