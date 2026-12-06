// Plain-language names for access grants and admin access changes, shared by
// the admin access page (server) and its form (client).
export const KIND_LABEL: Record<string, string> = {
  trial: "Prueba gratuita",
  courtesy: "Cortesía o promoción",
  extension: "Tiempo regalado",
  lifetime: "De por vida",
  referral: "Ganado con un referido",
  reward: "Canje de puntos",
};
const ACTION_LABEL: Record<string, string> = {
  "access.grant": "Acceso otorgado",
  "access.reset": "Volvió a cuenta regular",
  "access.suspend": "Acceso suspendido",
  "access.cancel": "Acceso cancelado",
  "access.resume": "Bloqueo retirado",
};
export function accessEventLabel(action: string, kind?: string | null) {
  const base = ACTION_LABEL[action] ?? "Cambio de acceso";
  return action === "access.grant" && kind && KIND_LABEL[kind]
    ? base + ": " + KIND_LABEL[kind]
    : base;
}
