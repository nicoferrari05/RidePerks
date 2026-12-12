# Comercios y acceso de conductores

## Operación

- Comercios: /business. El responsable actual conserva su acceso como administrador principal. Puede editar información, proponer beneficios, pausar/reactivar versiones aprobadas y crear invitaciones de personal.
- Invitaciones: enlace de un solo uso válido durante 48 horas. El empleado crea su propia cuenta de comercio y abre el enlace en la web, o lo pega en Escanear («¿Trabajas en un comercio?»), en la web o en la app. Los enlaces se almacenan como hashes; retirar un empleado desactiva su vinculación.
- Personal: solo consulta un QR y confirma su uso. Cada confirmación guarda redeemed_by. La confirmación vuelve a verificar acceso, vigencia, comercio, cuota y permiso; consultar no consume el código.
- Propuestas: /admin/reviews. Las versiones pendientes no modifican el beneficio publicado. Una aprobación de cambios conserva el estado pausado/activo actual; las nuevas ofertas aprobadas se activan según sus fechas.
- Administración de comercios: /admin/platform → Comercios abre una lista con buscador y filtros; cada comercio tiene su página (/admin/businesses/[id]) con sus datos, responsable, PIN, beneficios y la opción de eliminarlo. Para crear uno basta el nombre: empieza en pausa y solo se puede activar con una dirección. Cada beneficio tiene su página (/admin/benefits/[id]), con «Duplicar».
- Eliminar: un comercio o beneficio que nunca se usó se borra por completo. Si ya tiene canjes se archiva: deja de verse en las apps, el catálogo y el portal del comercio, se desvincula el responsable y se quita el PIN, pero el historial y las estadísticas se conservan y se puede restaurar (vuelve en pausa) desde el filtro «Archivados».
- Accesos: /admin/platform → Cuentas → la cuenta → Administrar membresía y acceso. /admin/access permite vincular una identidad personal autenticada mientras existe la sesión administrativa compartida. Las operaciones nuevas requieren ambas y registran el actor.
- Lifetime no necesita pagos; prueba y cortesía tienen vencimiento; las extensiones añaden días/meses al vencimiento efectivo. Suspender o cancelar bloquea el acceso hasta retirarlo expresamente, sin borrar pagos ni detener fechas. Una cortesía o una confirmación tardía de Yappy no retiran ese bloqueo. «Volver a cuenta regular» quita todo el acceso otorgado (Lifetime, pruebas, cortesías, extensiones y días ganados con referidos o puntos) y retira cualquier bloqueo; el tiempo pagado no se toca. Después el conductor puede pagar como cualquier otro.
- Yappy conserva precio, renovación manual, firmas e idempotencia. La renovación extiende la vigencia efectiva, incluso cuando contiene tiempo de cortesía.
- Estadísticas: agregaciones sobre todos los canjes del comercio en el período, horario de Panamá. Ahorro registrado distingue usos con importe conocido. No se calcula facturación porque no se registra consumo.

## Despliegue

Aplicar en orden 202609110001_merchant_roles.sql y 202609110002_access_and_review.sql antes del código. Eliminar y archivar necesitan 202612100001_remove_businesses_benefits.sql. El archivo artifacts/ACTUALIZAR_COMERCIOS_Y_ACCESOS.sql combina ambos. No contiene credenciales. Las migraciones conservan beneficios y pagos existentes y rellenan los propietarios en la nueva relación de miembros.

## Validación

npm test verifica SQL, permisos, invitaciones, revisión, acceso manual y Yappy. npm run test:e2e comprueba rutas públicas. npm run test:e2e:live usa registros temporales y comprueba registro, revisión de conductores y gestión de comercios. Ejecutar con TEST_BASE_URL apuntando al servidor bajo prueba; las pruebas administrativas usan ADMIN_PASSWORD de .env.local.

No están implementados Merchant Score, nuevos límites diarios/semanales, horarios, exclusividad, exportaciones ni un visor general de auditoría. Son propuestas pendientes de definición.
