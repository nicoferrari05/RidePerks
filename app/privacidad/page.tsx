import Link from "next/link";
import { LEGAL_ENTITY, LEGAL_ENTITY_FOLIO, PRIVACY_UPDATED } from "@/lib/platform/legal";
import type { ReactNode } from "react";
import { Logo } from "@/components/platform/ui";
import { publicPage } from "@/lib/share";
import "../platform.css";

const title = "Privacidad · RidePerks";
export const metadata = { title, ...publicPage("/privacidad", title) };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rp-stack" style={{ gap: 10 }}>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="rp-muted flex list-disc flex-col gap-2 pl-5">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

export default function Page() {
  return (
    <div className="rp-app">
      <main className="rp-main rp-stack rp-legal max-w-3xl">
        <Logo />
        <h1>Tu privacidad en RidePerks</h1>
        <p className="rp-muted">Última actualización: {PRIVACY_UPDATED}.</p>
        <p className="rp-muted">
          Esta política explica qué datos personales trata RidePerks, para qué, con quién los compartimos, dónde se
          guardan y por cuánto tiempo. Aplica a la web rideperks.app y a las apps RidePerks y RidePerks Comercios para
          iPhone y Android.
          Tratamos tus datos conforme a la Ley 81 de 2019 de Protección de Datos Personales de la República de Panamá.
        </p>

        <section className="rp-stack">
          <Section title="Quién es responsable">
            <p className="rp-muted">
              {LEGAL_ENTITY}, sociedad de emprendimiento inscrita al Folio No. {LEGAL_ENTITY_FOLIO} de la Sección
              Mercantil del Registro Público de Panamá, opera RidePerks, el club de beneficios para conductores en
              Panamá, y es responsable del tratamiento de los datos descritos aquí. Puedes escribirnos a
              soporte@rideperks.app o desde la sección de Ayuda de tu cuenta.
            </p>
          </Section>

          <Section title="Qué datos recopilamos">
            <List
              items={[
                <>
                  <strong>Cuenta de conductor:</strong> nombre, correo, WhatsApp y la plataforma en la que trabajas. Tu
                  contraseña se guarda cifrada por nuestro proveedor de inicio de sesión; nadie en RidePerks puede verla.
                </>,
                <>
                  <strong>Verificación:</strong> la captura de tu perfil de conductor que subes para verificar tu
                  cuenta. Es privada y se elimina en cuanto el equipo aprueba o rechaza la revisión. Guardamos una huella
                  cifrada del archivo (no la imagen) para detectar si la misma captura se usa en otra cuenta.
                </>,
                <>
                  <strong>Uso del club:</strong> los beneficios que usas (comercio, beneficio, fecha, monto ahorrado y,
                  si el comercio lo anota, el monto de la compra), los códigos que generas, tus favoritos, tus
                  calificaciones y comentarios, tus notificaciones, las solicitudes de ayuda que envías y los comercios
                  que nos pides sumar.
                </>,
                <>
                  <strong>Recompensas:</strong> tus puntos y cómo los ganaste, tus canjes de días gratis, los retos que
                  completas, tu código de invitación, quién te invitó y cuántos conductores invitaste, y si quieres que
                  se muestre tu nombre si ganas conductor del mes.
                </>,
                <>
                  <strong>Pagos:</strong> el plan, el monto, la fecha y el estado de cada orden pagada con Yappy. No
                  recibimos ni guardamos datos de tarjetas ni de cuentas bancarias: el pago ocurre dentro de Yappy.
                </>,
                <>
                  <strong>Comercios:</strong> nombre del negocio, datos de contacto de la persona responsable, dirección
                  y ubicación en el mapa, horario, logo y fotos, las cuentas de su personal y el PIN del comercio. El
                  nombre, la dirección, el horario, la ubicación, el logo y las fotos se muestran a los conductores y,
                  mientras dure su contrato, pueden aparecer en las redes sociales y la publicidad de RidePerks. Cada
                  vez que el comercio envía un beneficio a aprobación, guardamos qué versión de las normas para
                  comercios aceptó, cuándo y desde qué cuenta.
                </>,
                <>
                  <strong>Contrato con cada comercio:</strong> el nombre comercial, el RUC y, si es una sociedad, su razón
                  social y su folio en el Registro Público; el nombre, la cédula o el pasaporte de quien firma en nombre
                  del comercio, y el correo y el teléfono de contacto.
                </>,
                <>
                  <strong>Aceptación de esta política:</strong> la versión de los términos y de esta política que
                  aceptaste al crear tu cuenta, y la fecha.
                </>,
                <>
                  <strong>Notificaciones en el teléfono:</strong> si las permites en la app, el identificador que tu
                  teléfono da para recibir notificaciones (uno por teléfono), para enviarte los mismos avisos que ves en
                  la campana.
                </>,
                <>
                  <strong>Medición del uso:</strong> qué páginas públicas del sitio se visitan (sin cookies y sin saber
                  quién eres) y algunos pasos de tu cuenta: registro, verificación enviada y aprobada, pago de la
                  membresía y uso de un beneficio. Esos pasos van solo con el identificador interno de tu cuenta, nunca
                  con tu nombre, correo, teléfono, capturas ni códigos.
                </>,
                <>
                  <strong>Datos técnicos:</strong> las cookies de sesión y la información que tu navegador o teléfono
                  envía al usar el servicio (como la dirección IP y el tipo de dispositivo), que nuestros proveedores
                  registran por seguridad y funcionamiento.
                </>,
                <>
                  <strong>Reportes de errores:</strong> si algo falla en la web o en la app, se registra qué falló: el
                  mensaje técnico, la pantalla o la dirección de la página (sin sus parámetros), el tipo de navegador
                  o de teléfono y su sistema, y la versión de la app. Nunca van tu nombre, correo, teléfono, dirección
                  IP, el identificador de tu cuenta, capturas de pantalla ni códigos.
                </>,
              ]}
            />
            <p className="rp-muted">
              No recopilamos tu ubicación ni tus contactos, y no pedimos documentos de identidad. Si eliges ordenar los
              comercios por cercanía, tu ubicación se usa solo en tu dispositivo para calcular las distancias: no se
              envía a RidePerks ni se guarda. No incluyas datos de
              pasajeros ni documentos en tus capturas o mensajes.
            </p>
          </Section>

          <Section title="Para qué los usamos">
            <List
              items={[
                "Crear y mantener tu cuenta, e iniciar tu sesión.",
                "Verificar que eres conductor o repartidor activo.",
                "Mostrarte beneficios, generar tus códigos y registrar cada uso confirmado.",
                "Procesar tu membresía, mostrar tu vigencia, enviarte el recibo de cada pago y emitir la factura que corresponda.",
                "Sumar tus puntos, aplicar los días gratis que canjeas o ganas por invitar, y elegir al conductor del mes.",
                "Enviarte avisos de tu cuenta: resultado de la verificación, pago recibido, membresía por vencer, recompensas y cambio de contraseña.",
                "Si no tienes membresía, enviarte un resumen mensual por correo con lo que ahorraron los miembros. Puedes desactivarlo en Cuenta o desde el enlace del correo.",
                "Contactarte por correo o WhatsApp sobre tu cuenta, tu verificación o una solicitud de ayuda.",
                "Prevenir fraude, abusos y usos duplicados, y proteger la plataforma. Por ejemplo, el equipo revisa usos poco comunes (muchos en un mismo día, o en comercios distintos con minutos de diferencia) y capturas de verificación repetidas entre cuentas, y comprueba que quien usa un código de invitación se suma por primera vez.",
                "Mostrar a cada comercio cuántos usos, ahorros y ventas generó, sin datos de contacto de los conductores.",
                "Firmar y cumplir el contrato con cada comercio afiliado, y publicar sus beneficios.",
                "Medir, en conjunto, cuántas personas visitan el sitio y avanzan en cada paso (registro, verificación, pago y primer uso) para saber dónde se traban y mejorar el servicio.",
                "Detectar y corregir los errores de la web y de la app.",
              ]}
            />
            <p className="rp-muted">
              Usamos tus datos para prestarte el servicio que pediste, cumplir obligaciones legales y contables, y
              proteger el club. No vendemos ni alquilamos tus datos, no mostramos publicidad y no usamos herramientas
              de rastreo publicitario. Para medir el uso del servicio usamos PostHog sin cookies, como se explica
              abajo.
            </p>
          </Section>

          <Section title="Qué ve el comercio">
            <p className="rp-muted">
              Al confirmar tu código, el comercio ve tu nombre y el beneficio a aplicar. No ve tu correo, tu teléfono,
              tu contraseña ni tu captura de verificación. Sus reportes y descargas muestran los usos y los montos sin
              nombres de conductores, y las calificaciones solo como promedio, sin tus comentarios. Cada comercio
              firma un contrato con RidePerks que le obliga a usar esos datos solo para registrar y atender tus usos,
              y a no copiarlos, venderlos ni usarlos para otros fines, conforme a la Ley 81 de 2019.
            </p>
          </Section>

          <Section title="Qué ven otros conductores">
            <p className="rp-muted">
              Si invitas a alguien, solo ves cuántos conductores se registraron con tu código y cuántos pagaron, no sus
              nombres. Si ganas conductor del mes, los demás conductores ven tu nombre y la inicial de tu apellido solo
              si activaste “Mostrar mi nombre si gano”; si no, solo verán que ganó un conductor. La imagen de “Compartir
              mi ahorro” muestra tu ahorro y tu código de invitación, sin tu nombre, y solo se comparte si tú la
              envías.
            </p>
          </Section>

          <Section title="Proveedores que tratan datos por nosotros">
            <p className="rp-muted">
              Para funcionar usamos estos servicios. Cada uno trata solo lo necesario para su tarea, bajo sus propias
              políticas de privacidad y seguridad:
            </p>
            <List
              items={[
                <>
                  <strong>Supabase:</strong> base de datos, inicio de sesión y almacenamiento de archivos (capturas de
                  verificación, logos y fotos de comercios). Guarda los datos de tu cuenta y de tu uso del club.
                </>,
                <>
                  <strong>Vercel:</strong> aloja la web y sus servidores. Registra datos técnicos de cada visita, como la
                  dirección IP, para operar y proteger el servicio.
                </>,
                <>
                  <strong>Resend:</strong> envía los correos de la plataforma. Recibe tu correo y el contenido del
                  mensaje.
                </>,
                <>
                  <strong>Cloudflare Turnstile:</strong> comprueba que quien crea una cuenta no es un programa
                  automático. Analiza datos técnicos de tu navegador o teléfono durante el registro.
                </>,
                <>
                  <strong>Yappy (Banco General):</strong> procesa los pagos de la membresía. Recibe el monto y la
                  referencia de la orden; tus datos de pago los maneja Yappy.
                </>,
                <>
                  <strong>Mapas:</strong> en la web, el mapa de comercios se descarga de OpenFreeMap (con datos de
                  OpenStreetMap); en la app usa Apple Maps en iPhone y Google Maps en Android. Estos servicios reciben tu
                  dirección IP al cargar el mapa, pero RidePerks no les envía tu ubicación.
                </>,
                <>
                  <strong>Expo y Apple Push Notification service:</strong> entregan las notificaciones de la app en tu
                  teléfono. Reciben el identificador de notificaciones de tu teléfono y el texto de cada aviso.
                </>,
                <>
                  <strong>PostHog:</strong> mide las visitas a las páginas públicas del sitio y los pasos de cuenta
                  descritos arriba. No usa cookies ni guarda nada en tu navegador. Recibe la dirección IP de la visita
                  para calcular un identificador anónimo que cambia cada día; no recibe tu nombre, correo, teléfono,
                  capturas ni códigos, y no mide las pantallas de tu cuenta.
                </>,
                <>
                  <strong>Sentry:</strong> recibe los reportes de errores de la web y de la app descritos arriba, para
                  que podamos corregirlos. No guarda tu dirección IP y no recibe tu nombre, correo, teléfono, el
                  identificador de tu cuenta, capturas de pantalla ni códigos.
                </>,
                <>
                  <strong>Apple App Store y Google Play:</strong> distribuyen la app y tratan los datos de tu cuenta de
                  tienda según sus propias políticas.
                </>,
              ]}
            />
            <p className="rp-muted">
              Algunos de estos proveedores guardan o procesan datos fuera de Panamá, principalmente en Estados Unidos.
              Elegimos proveedores que aplican medidas de seguridad reconocidas y les damos acceso solo a lo necesario.
            </p>
          </Section>

          <Section title="Cookies y datos en tu dispositivo">
            <List
              items={[
                "Cookies necesarias para mantener tu sesión iniciada (y la del equipo en el panel de administración). No usamos cookies de publicidad ni de analítica: la medición de visitas funciona sin cookies ni almacenamiento en tu navegador.",
                "Tu preferencia de tema (claro u oscuro) se guarda en tu navegador.",
                "La web puede guardar archivos estáticos para cargar más rápido y una página para cuando no hay conexión. No guarda páginas privadas ni códigos.",
                "En la app, tu sesión se guarda en el almacenamiento seguro del teléfono.",
                "La app guarda en tu teléfono una copia de las últimas pantallas que viste (Inicio, beneficios, comercios, actividad y cuenta) para mostrarlas aunque no tengas señal. Nunca guarda códigos: cada código se pide al servidor. La copia se borra al cerrar sesión o cerrar tu cuenta.",
              ]}
            />
          </Section>

          <Section title="Permisos del teléfono">
            <p className="rp-muted">
              La cámara se usa solo cuando la activas: para que un comercio escanee el código de un conductor, o para
              tomar la foto de una captura, un logo o una foto del comercio. El código se lee en el dispositivo; no
              guardamos video ni imágenes de la cámara. El acceso a tus fotos se usa solo para el archivo que eliges
              subir. La ubicación se pide solo si tocas la opción de ordenar los comercios por cercanía, mientras usas
              la app o la web, y no sale de tu dispositivo. Las notificaciones se piden después de iniciar sesión y
              puedes apagarlas en los ajustes del teléfono. Mientras muestras un código, la app sube el brillo de la
              pantalla y lo devuelve al quitarlo.
            </p>
          </Section>

          <Section title="Cuánto tiempo los conservamos">
            <List
              items={[
                "Los datos de tu cuenta, mientras tu cuenta exista.",
                "La captura de verificación, hasta que el equipo aprueba o rechaza la revisión; después se elimina. Su huella cifrada se conserva para prevenir fraude.",
                "Tus puntos, canjes e invitaciones, mientras tu cuenta exista. Los puntos no vencen mientras la cuenta esté abierta.",
                "Los códigos de beneficio vencen a los 2 minutos y sirven una sola vez.",
                "El identificador de notificaciones de un teléfono, hasta que cierras sesión en ese teléfono, desinstalas la app o cierras tu cuenta.",
                "Los registros para limitar intentos (por ejemplo, de inicio de sesión) guardan la dirección IP solo como una huella cifrada y se borran en un día.",
                "Si alguna vez pagaste la membresía y cierras tu cuenta, una huella cifrada de tu correo y otra de tu teléfono, hasta 12 meses. No muestran tu correo ni tu teléfono, no están unidas a tu cuenta cerrada y solo sirven para saber, si vuelves con un código de invitación, que no es tu primera vez.",
                "Los pagos y recibos, el tiempo que exigen las normas contables y fiscales.",
                "Los contratos con comercios y sus datos, mientras el contrato esté vigente y después, el tiempo que exige la ley.",
                "Las visitas y pasos de cuenta medidos con PostHog, hasta un año.",
                "Los reportes de errores en Sentry, hasta 90 días.",
              ]}
            />
            <p className="rp-muted">
              Si cierras tu cuenta, bloqueamos el acceso y borramos tu nombre, correo, teléfono, plataforma, favoritos,
              notificaciones, comentarios de calificaciones, mensajes de ayuda y capturas. Conservamos el registro de
              usos, pagos y recompensas, ya sin tu nombre, porque lo necesitamos para la contabilidad, las estadísticas
              de los comercios y la prevención de fraude. Los puntos sin canjear se pierden y tu código de invitación
              deja de funcionar. Si quieres volver, puedes crear una cuenta nueva con el mismo correo; empieza de
              cero.
            </p>
          </Section>

          <Section title="Tus derechos">
            <p className="rp-muted">
              Puedes pedir acceso a tus datos, su rectificación, su cancelación, oponerte a un tratamiento y pedir una
              copia para llevarla a otro servicio (portabilidad). Para hacerlo:
            </p>
            <List
              items={[
                "Corrige tu nombre, WhatsApp y plataforma desde Mi cuenta.",
                <>
                  Cierra tu cuenta desde Cuenta → Eliminar mi cuenta, en la web o en la app. Los pasos, y cómo pedirlo si
                  no puedes entrar, están en{" "}
                  <Link className="rp-text-link" href="/eliminar-cuenta">
                    Eliminar tu cuenta
                  </Link>
                  .
                </>,
                "Para cualquier otra solicitud, escribe desde Ayuda o a soporte@rideperks.app.",
              ]}
            />
            <p className="rp-muted">
              Respondemos dentro de los plazos que establece la ley. Si no estás de acuerdo con nuestra respuesta,
              puedes acudir a la Autoridad Nacional de Transparencia y Acceso a la Información (ANTAI).
            </p>
          </Section>

          <Section title="Seguridad">
            <p className="rp-muted">
              Todo el tráfico va cifrado (HTTPS). Las contraseñas se guardan cifradas. Las capturas de verificación
              están en un almacenamiento privado y el equipo las abre con enlaces temporales que vencen en minutos. El
              acceso del equipo a los datos se limita a lo necesario para operar el club y sus acciones quedan
              registradas.
            </p>
          </Section>

          <Section title="Menores de edad">
            <p className="rp-muted">RidePerks es solo para personas mayores de edad.</p>
          </Section>

          <Section title="Cambios a esta política">
            <p className="rp-muted">
              Publicaremos cualquier cambio en esta página, con su fecha. Si el cambio es importante, también te
              avisaremos en la plataforma o por correo.
            </p>
          </Section>
        </section>
        <Link className="rp-text-link" href="/terminos">
          Términos de uso →
        </Link>
        <Link className="rp-text-link" href="/">
          Volver al inicio →
        </Link>
      </main>
    </div>
  );
}
