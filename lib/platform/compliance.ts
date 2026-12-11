// Normas de cumplimiento para comercios afiliados (issue #51, December 3,
// 2026). One text, used in three places:
//  * the public page /normas-comercios,
//  * the checkbox a business must tick before sending a benefit for
//    publication (web portal and the RidePerks Comercios app), which stores
//    COMPLIANCE_VERSION with the proposal,
//  * the merchant agreement (Contrato de Afiliación de Comercios, short
//    template of December 10, 2026, reviewed December 12): cláusulas
//    SEGUNDA and TERCERA make these rules part of the contract, CUARTA
//    sets the approval of changes, and DÉCIMA lets RidePerks update them
//    with 15 days' notice (the business may then end the contract).
//    Keep them in step with the contract's own duties in TERCERA and CUARTA.
// Plain data, no server-only imports: the app API and the page both read it.
// Changing the rules means a new version (and the next benefit asks again).
// 1.1 (December 4, 2026): aligned with the signed contract (15 days' notice
// instead of 30, fuerza mayor or caso fortuito, the contract's term).
// 1.2 (December 12, 2026): no more notice period; every new benefit, change
// to the offer or its conditions, pause, reactivation or removal waits for
// RidePerks' approval (at most 10 business days), name and description
// publish at once, and RidePerks pauses the same day on fuerza mayor
// (contract cláusula CUARTA, the version reviewed by the lawyer).

export const COMPLIANCE_VERSION = "1.2";
export const COMPLIANCE_DATE = "12 de diciembre de 2026";
export const COMPLIANCE_PATH = "/normas-comercios";

/** The sentence next to the checkbox (web and app use the same words). */
export const COMPLIANCE_CHECKBOX =
  "Confirmo que mi comercio cumplirá este beneficio tal como está publicado, según el Contrato de Afiliación con RidePerks y las Normas de cumplimiento para comercios.";

export const COMPLIANCE_REQUIRED =
  "Marca la casilla de las Normas de cumplimiento para enviar el beneficio a aprobación.";

export const COMPLIANCE_RULES: { title: string; text: string }[] = [
  {
    title: "Cumplir lo publicado",
    text: "El comercio aplica cada beneficio tal como aparece en RidePerks, durante toda la vigencia del contrato y en todas las sucursales incluidas.",
  },
  {
    title: "Sin condiciones ocultas",
    text: "El beneficio se aplica a todo conductor que presente un código válido de RidePerks (QR, código escrito o escaneo con PIN). No se piden compras mínimas, requisitos ni restricciones que no estén escritos en el beneficio.",
  },
  {
    title: "Precio honesto",
    text: "El descuento se calcula sobre el precio normal que paga cualquier cliente ese día. No se sube el precio, no se cambia el producto ni se reduce la cantidad para compensar el beneficio.",
  },
  {
    title: "Registrar cada uso",
    text: "Cada beneficio aplicado se registra en RidePerks en el momento, escaneando el código o con el PIN. No se registran usos que no ocurrieron ni se aplica un beneficio de RidePerks sin registrarlo.",
  },
  {
    title: "Personal preparado",
    text: "El comercio capacita a su personal para reconocer y aplicar los beneficios, guarda en reserva su PIN y responde por los usos hechos con sus cuentas o su PIN.",
  },
  {
    title: "Cambios con aprobación",
    text: "Los beneficios nuevos y los cambios al descuento, sus condiciones, límites o fechas, así como pausar, reactivar o eliminar un beneficio, se solicitan en RidePerks y rigen cuando el equipo de RidePerks los aprueba, en un plazo máximo de 10 días hábiles; mientras tanto, el beneficio se aplica tal como está publicado. El nombre y la descripción se pueden actualizar al instante, sin cambiar el descuento ni sus condiciones. Por fuerza mayor o caso fortuito, RidePerks pausa el beneficio el mismo día del aviso. Los códigos generados antes de un cambio se respetan.",
  },
  {
    title: "Información al día",
    text: "Nombre, dirección, sucursales, horarios, logo y fotos se mantienen al día. Lo publicado es verdadero y el comercio debe acreditar que tiene derecho a usar las imágenes y marcas que sube.",
  },
  {
    title: "Trato igual",
    text: "Los conductores de RidePerks reciben el mismo trato y la misma calidad que cualquier otro cliente.",
  },
  {
    title: "Datos de los conductores",
    text: "Los datos que el comercio ve en RidePerks se usan solo para registrar y atender los usos. No se copian, venden ni usan para otros fines, según la Ley 81 de 2019 de protección de datos personales.",
  },
  {
    title: "Reclamos y consecuencias",
    text: "RidePerks atiende los reclamos de los conductores y puede pedir explicaciones al comercio, que debe darlas. Si una norma no se cumple, RidePerks puede avisar, pausar el beneficio, retirar al comercio del catálogo o terminar el contrato, según la gravedad.",
  },
];
