// Public contact channels for the site (December 16, 2026). WhatsApp:
// +507 6161-6360, the number the user chose for the site.
export const WHATSAPP_NUMBER = "50761616360";
export const WHATSAPP_DISPLAY = "+507 6161-6360";

/** A wa.me link that opens WhatsApp with `text` already typed. */
export function whatsappLink(text: string) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

/** For businesses that want to join, from the landing. */
export const MERCHANT_WHATSAPP = whatsappLink(
  "Hola, tengo un comercio y quiero saber cómo unirme a RidePerks.",
);

/** For anyone, from the footer of every public page. */
export const CONTACT_WHATSAPP = whatsappLink("Hola RidePerks, tengo una pregunta.");
export const CONTACT_EMAIL = "soporte@rideperks.app";

/** Shown on every public page: we name these apps, we aren't part of them. */
export const NOT_AFFILIATED =
  "RidePerks es un servicio independiente. No está afiliado a Uber, Uber Eats, InDrive, PedidosYa ni a ninguna otra plataforma.";
