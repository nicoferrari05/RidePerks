import { LEGAL_ENTITY, LEGAL_ENTITY_FOLIO, TERMS_UPDATED } from "@/lib/platform/legal";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/platform/ui";
import { publicPage } from "@/lib/share";
import "../platform.css";

const title = "Términos de uso · RidePerks";
export const metadata = { title, ...publicPage("/terminos", title) };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rp-stack" style={{ gap: 10 }}>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export default function Page() {
  return (
    <div className="rp-app">
      <main className="rp-main rp-stack rp-legal max-w-3xl">
        <Logo />
        <h1>Términos de uso</h1>
        <p className="rp-muted">Última actualización: {TERMS_UPDATED}.</p>
        <p className="rp-muted">
          Estos términos regulan el uso de RidePerks en la web rideperks.app y en las apps para iPhone y Android
          (RidePerks y RidePerks Comercios). Al crear una cuenta los aceptas, junto con nuestra{" "}
          <Link href="/privacidad" className="underline underline-offset-4">
            política de privacidad
          </Link>
          .
        </p>
        <p className="rp-muted">
          RidePerks es un servicio de {LEGAL_ENTITY}, sociedad de emprendimiento inscrita al Folio No.{" "}
          {LEGAL_ENTITY_FOLIO} de la Sección Mercantil del Registro Público de Panamá (“RidePerks” o “nosotros”).
        </p>

        <section className="rp-stack">
          <Section title="Qué ofrece RidePerks">
            <p className="rp-muted">
              RidePerks es un club de beneficios para conductores y repartidores en Panamá. Permite consultar ofertas de
              comercios aliados y presentar un código para solicitar su aplicación. No ofrece viajes, empleo ni
              servicios de transporte, y no está afiliado a Uber, InDrive, PedidosYa ni a otras plataformas.
            </p>
          </Section>

          <Section title="Tu cuenta">
            <p className="rp-muted">
              Debes ser mayor de edad, proporcionar información correcta y trabajar como conductor o repartidor en una
              plataforma admitida. Tu cuenta es personal. Mantén tu contraseña privada y avisa al equipo si sospechas
              un acceso no autorizado.
            </p>
          </Section>

          <Section title="Membresía y pagos">
            <p className="rp-muted">
              El registro es gratuito. La membresía cuesta $15.00 por mes, o $150.00 por 12 meses en un solo pago (plan
              anual), con renovación manual mediante Yappy y sin cargos automáticos. El período comienza cuando se
              confirma el pago; una renovación anticipada se suma al vencimiento actual. El plan anual no se cobra en
              cuotas ni se renueva solo. Mientras el acceso gratuito promocional siga activo, la plataforma no solicita
              pagos. Consulta tu vigencia y las condiciones antes de pagar en Mi membresía. El pago lo procesa Yappy,
              bajo sus propias condiciones. Si necesitas ayuda con un cobro, utiliza Ayuda y soporte.
            </p>
          </Section>

          <Section title="Verificación y beneficios">
            <p className="rp-muted">
              Para usar beneficios debes verificar tu cuenta. Cada oferta tiene sus propias condiciones, fechas y
              límites, disponibles antes de generar el código. Confirma su disponibilidad con el comercio antes de
              consumir. Los códigos vencen a los 2 minutos y son de un solo uso. El comercio es responsable del producto
              o servicio que vende y de aplicar el beneficio publicado.
            </p>
            <p className="rp-muted">
              Cada comercio afiliado firma un contrato con RidePerks por el que se compromete a aplicar el beneficio tal
              como está publicado, sin condiciones ocultas, sobre su precio normal y con el mismo trato que da a
              cualquier cliente. RidePerks no es parte de la venta entre tú y el comercio. Si un comercio no te aplica
              un beneficio publicado, repórtalo desde Ayuda: lo revisamos con el comercio y podemos pausar o retirar el
              beneficio.
            </p>
          </Section>

          {/* Keep these numbers in step with lib/platform/rewards.ts. */}
          <Section title="Recompensas">
            <p className="rp-muted">
              Ganas puntos al usar beneficios (5 por uso, hasta 2 usos al día), al pagar la membresía (25 por mes o 300
              con el plan anual), al completar retos y al invitar a un conductor: cuando hace su primer pago, tú recibes
              100 puntos y un mes gratis. Puedes canjear 500 puntos por 7 días de membresía o 2,000 por 30 días; los
              días se suman a tu vigencia. No se puede canjear mientras el acceso gratuito promocional siga activo ni si
              tienes acceso permanente.
            </p>
            <p className="rp-muted">
              El código de quien te invitó se agrega al registrarte o después, siempre antes de tu primer pago, y no
              puedes usar el tuyo. Cada mes, quien sume más puntos por usos, retos e invitaciones (los pagos no cuentan)
              gana un mes gratis como conductor del mes; su nombre se muestra solo si lo autorizó.
            </p>
            <p className="rp-muted">
              Los puntos no tienen valor en dinero, no se cambian por efectivo ni se transfieren a otra persona, y se
              pierden si cierras tu cuenta. Podemos anular puntos, días o premios obtenidos con uso indebido, y cambiar
              los valores o las reglas de Recompensas publicándolo aquí; los puntos que ya ganaste se mantienen.
            </p>
          </Section>

          <Section title="Para comercios">
            <p className="rp-muted">
              Cada comercio se afilia firmando un Contrato de Afiliación de Comercios con {LEGAL_ENTITY} y acepta las{" "}
              <Link href="/normas-comercios" className="underline underline-offset-4">
                Normas de cumplimiento para comercios
              </Link>
              , que forman parte de ese contrato. Estos términos resumen lo principal; si algo difiere, prevalece el
              contrato firmado.
            </p>
            <p className="rp-muted">
              La afiliación no tiene costo y RidePerks no cobra comisiones por los usos. El comercio define libremente
              sus beneficios, condiciones y límites, y asume su costo: RidePerks no paga ni reembolsa el valor de los
              descuentos. El equipo de RidePerks revisa cada beneficio antes de publicarlo y puede pedir cambios. Al
              publicarlo, el comercio se compromete a aplicarlo tal como está publicado a todo conductor que presente
              un código válido, y a registrar cada uso en el momento, escaneando el código o con su PIN.
            </p>
            <p className="rp-muted">
              Los cambios al descuento o sus condiciones, y pausar, reactivar o eliminar un beneficio, se solicitan
              en la plataforma y rigen cuando RidePerks los aprueba, en un máximo de 10 días hábiles; mientras tanto,
              el beneficio se aplica tal como está publicado. El nombre y la descripción del beneficio se pueden
              actualizar al instante. Por fuerza mayor o caso fortuito, RidePerks pausa el beneficio el mismo día del
              aviso. Los códigos generados antes de un cambio o una pausa se respetan. RidePerks puede pausar un beneficio si recibe reclamos fundados o detecta un uso
              indebido, avisando al comercio. El comercio es responsable de sus productos, precios y atención, de las
              cuentas de su personal y de mantener privado su PIN.
            </p>
            <p className="rp-muted">
              Mientras dure el contrato, RidePerks muestra el nombre, la dirección, el horario, la ubicación, el logo,
              las fotos y los beneficios del comercio en su sitio web y sus apps, y puede usarlos en sus redes sociales
              y su publicidad. El comercio usa los datos de los conductores solo para registrar y atender los usos.
            </p>
          </Section>

          <Section title="Uso responsable">
            <p className="rp-muted">
              No compartas ni vendas códigos, no suplantes a otra persona, no crees cuentas para ganar invitaciones ni
              intentes registrar usos inexistentes o alterar la plataforma. Podemos suspender o cerrar una cuenta por uso indebido. Puedes pedir la revisión de
              tu caso desde Ayuda.
            </p>
          </Section>

          <Section title="Cerrar tu cuenta">
            <p className="rp-muted">
              Puedes cerrar tu cuenta cuando quieras desde Cuenta → Eliminar cuenta, en la web o en la app. Al cerrarla
              pierdes el acceso a la plataforma, a la membresía vigente y a tus puntos sin canjear. La política de privacidad explica qué datos
              borramos y cuáles conservamos.
            </p>
          </Section>

          <Section title="Disponibilidad y responsabilidad">
            <p className="rp-muted">
              Trabajamos para que la plataforma esté disponible y funcione bien, pero puede tener interrupciones por
              mantenimiento o por fallas de nuestros proveedores. Los beneficios dependen de cada comercio y pueden
              cambiar o dejar de estar disponibles. RidePerks no es responsable de los productos o servicios que venden
              los comercios.
            </p>
          </Section>

          <Section title="Cambios y ley aplicable">
            <p className="rp-muted">
              Publicaremos cualquier cambio de estos términos en esta página, con su fecha; si es importante, también te
              avisaremos en la plataforma o por correo. Estos términos se rigen por las leyes de la República de Panamá.
              Para preguntas sobre tu cuenta o un beneficio, utiliza Ayuda o escribe a soporte@rideperks.app.
            </p>
          </Section>
        </section>
        <Link className="rp-text-link" href="/login">
          Ir a mi cuenta →
        </Link>
        <Link className="rp-text-link" href="/privacidad">
          Política de privacidad →
        </Link>
      </main>
    </div>
  );
}
