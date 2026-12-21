import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { sendEmail } from "@/lib/email";
import { brandEmail } from "@/lib/email-layout";

// "Olvidé mi contraseña" (December 21, 2026). Supabase's own email makes a
// link that only opens in the browser that asked for it (PKCE: that browser
// keeps the other half in a cookie). Asked from the phone app, the link
// opened in Safari or in the mail app and always answered "El enlace
// venció". This one is made by the server, so it opens anywhere, and it
// leaves through Resend like the rest of our emails.

const site = () => (process.env.SITE_URL || "https://rideperks.app").replace(/\/$/, "");

/** Without Resend the caller falls back to Supabase's email. */
export function recoveryEmailReady() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

/**
 * Sends the link if the email has an account; does nothing otherwise. Run it
 * after answering: neither the message nor the time taken may tell whether
 * the account exists.
 */
export async function sendRecoveryEmail(email: string) {
  const { data, error } = await getSupabaseAdmin().auth.admin.generateLink({
    type: "recovery",
    email,
  });
  if (error) {
    // 404: nobody has that email. Anything else is ours to look at.
    if (error.status !== 404) console.error("[recovery]", error.status, error.code);
    return false;
  }
  const url =
    site() +
    "/auth/callback?type=recovery&token_hash=" +
    encodeURIComponent(data.properties.hashed_token);
  const sent = await sendEmail(
    email,
    "Cambia tu contraseña de RidePerks",
    "Recibimos una solicitud para cambiar la contraseña de tu cuenta de RidePerks." +
      "\n\nElige una nueva aquí: " +
      url +
      "\n\n¿No fuiste tú? Ignora este correo: tu contraseña actual sigue igual. El enlace es de un solo uso y vence pronto.",
    brandEmail({
      site: site(),
      preheader: "Usa este enlace para elegir una nueva contraseña. Es de un solo uso.",
      title: "Elige una nueva contraseña.",
      blocks: [
        {
          kind: "text",
          text: "Recibimos una solicitud para cambiar la contraseña de tu cuenta de RidePerks. Pulsa el botón para elegir una nueva.",
        },
      ],
      action: { label: "Cambiar mi contraseña", url },
      footnote:
        "¿No fuiste tú? Ignora este correo: tu contraseña actual sigue igual. El enlace es de un solo uso y vence pronto.",
    }),
  );
  if (!sent) console.error("[recovery] the email could not be sent");
  return sent;
}
