# RidePerks: store listing drafts

Drafts for the first App Store and Google Play submission. Store copy is in
Spanish (tuteo); the App Review notes are in English. Paste them into App
Store Connect and the Play Console, and adjust before sending.

Rules these drafts follow:

- No "Uber", "InDrive" or "PedidosYa" in the name, subtitle, keywords or
  short description (App Store guideline 5.2). The full description names
  them only to say RidePerks is not affiliated with them.
- No mention of Android in the App Store copy, nor of iPhone in Play's.
- No promise about how many businesses or benefits there are: the catalog is
  still filling up.
- Rewards and referrals are left out until they are live and the privacy
  policy and terms mention them; add a line then.
- Demo credentials go **only** into App Store Connect and the Play Console,
  never into this file or any other file in the repo (it is public).

Character counts were checked when written; check again after any edit.

---

## Store copy (Spanish)

### Name (App Store, 30 max; Google Play title, 30 max)

```
RidePerks
```

Alternative if "RidePerks" alone is taken or reads too bare in search (30
characters):

```
RidePerks: club de conductores
```

### Subtitle (App Store, 30 max)

```
Descuentos para conductores
```

(27 characters.) Alternative: `Ahorra en gasolina y comida` (27).

### Keywords (App Store, 100 max, commas without spaces)

Don't repeat the name or the subtitle words: Apple already indexes them.

```
taxi,delivery,repartidor,gasolina,combustible,taller,ahorro,beneficios,cupones,panamá,transporte
```

(96 characters.)

### Short description (Google Play, 80 max)

```
Descuentos en gasolina, comida y taller para conductores de apps en Panamá.
```

(75 characters.)

### Promotional text (App Store, 170 max, optional, can change without review)

```
Tu trabajo rinde más cuando gastas menos: descuentos reales en combustible, comida, taller y salud, solo para conductores y repartidores.
```

(137 characters.)

### Full description (both stores, 4000 max)

```
RidePerks es el club de beneficios para conductores y repartidores de apps de transporte y delivery en Panamá. Negociamos descuentos reales con comercios locales para que lo que ya gastas en tu trabajo rinda más.

CÓMO FUNCIONA
1. Crea tu cuenta gratis y verifica que eres conductor o repartidor activo.
2. Activa tu membresía para usar los beneficios.
3. En el comercio, abre el beneficio y muestra tu código QR. El comercio lo escanea y el descuento se aplica en el momento.

QUÉ ENCUENTRAS
• Descuentos en combustible, comida, mantenimiento del carro, salud y más, en comercios aliados de Ciudad de Panamá.
• Un mapa con los comercios, sus horarios y cómo llegar.
• Tu ahorro del mes y el total, siempre al día.
• Favoritos, búsqueda y filtros por categoría o por lo que está abierto ahora.
• Avisos de tu cuenta: verificación, pagos y beneficios usados.

MEMBRESÍA
Puedes crear tu cuenta, verificarte y ver los beneficios sin pagar. Para usar los descuentos en los comercios necesitas la membresía, mensual o anual. Se paga con Yappy y no tiene cargos automáticos: tú decides cuándo renovar. Cada pago tiene su recibo.

PARA COMERCIOS
Si tienes un comercio, RidePerks te trae clientes que manejan todos los días. Desde la app escaneas el código del conductor, ves cuántos usos y ventas generó cada beneficio, propones nuevos beneficios y administras tu horario, fotos y personal. Tu equipo puede confirmar usos con el PIN del comercio, sin crear una cuenta.

TU PRIVACIDAD
No vendemos tus datos, no mostramos publicidad y no usamos rastreo de terceros. Puedes eliminar tu cuenta cuando quieras desde la app.

RidePerks es un servicio independiente. No está afiliado a Uber, InDrive ni PedidosYa.
```

### Store fields

| Field | Value |
| --- | --- |
| Category | Estilo de vida (Lifestyle), both stores |
| Primary language | Español (México) in App Store Connect; es-419 in Play |
| Support URL | `https://rideperks.app` (footer: Contáctanos) |
| Marketing URL | `https://rideperks.app` |
| Privacy policy URL | `https://rideperks.app/privacidad` |
| Account deletion URL (Play) | `https://rideperks.app/eliminar-cuenta` |
| Age rating | Answer both questionnaires honestly: no violence, gambling, mature themes or user-to-user chat. The service is for adults (see the terms). |

---

## App Review notes (English, App Store Connect → App Review Information)

Fill the bracketed placeholders in App Store Connect only. Never commit real
credentials.

```
WHAT RIDEPERKS IS
RidePerks is a discount club for ride-hailing and delivery drivers in Panama. Drivers get in-person discounts at partner businesses (gas stations, mechanics, restaurants, health services). The business scans the driver's one-time QR code at the counter and applies the discount on the spot.

PAYMENTS (GUIDELINE 3.1.3(e))
The paid membership gives access to discounts that are used in person, at physical businesses in Panama: fuel, food, car maintenance and health services. It does not unlock any digital content, feature or functionality inside the app; the app is how the driver finds a business and shows the code at the counter. Because it is a real-world service, it is paid with Yappy (Banco General's payment service in Panama) and not with In-App Purchase, as allowed by guideline 3.1.3(e). The membership screen says this plainly ("Te da acceso a los descuentos que usas en persona en los comercios aliados"). There are no automatic renewals.

DEMO ACCOUNTS
The reviewer does not need to pay or verify anything: the driver account below is already verified and has an active membership.

1) Driver (verified, active membership)
   Sign-in screen → "Conductor" tab
   Email: [DRIVER_DEMO_EMAIL]
   Password: [DRIVER_DEMO_PASSWORD]

2) Business owner
   Sign-in screen → "Comercio" tab
   Email: [BUSINESS_DEMO_EMAIL]
   Password: [BUSINESS_DEMO_PASSWORD]

3) Staff PIN (staff of the same business, no account needed)
   Sign-in screen → "PIN" tab
   PIN: [STAFF_DEMO_PIN]

HOW TO TRY A REDEMPTION
1. On device A, sign in as the driver. Open Beneficios, choose a benefit and tap "Generar mi código". A QR code appears (valid for 2 minutes, single use).
2. On device B, sign in as the business owner (or with the staff PIN). The "Escanear" tab opens the camera; scan the QR code, check the preview and confirm.
3. With a single device: copy the code shown under the driver's QR, sign out, sign in as the business and tap "¿Falla la cámara? Escribe el código" on the Escanear tab.
The use then appears in the driver's Actividad and in the business's Actividad.

PERMISSIONS
- Camera: only on the business "Escanear" screen, to read the driver's QR code.
- Photos: only when the user picks an image (driver verification screenshot, business logo or photos), through the system photo picker.
- Location (optional, while in use): only when the driver taps the option to sort businesses by distance. It is used on the device and never sent to our servers.

ACCOUNT DELETION
Cuenta → "Eliminar mi cuenta" (driver and business). Public instructions: https://rideperks.app/eliminar-cuenta

RidePerks is an independent service and is not affiliated with Uber, InDrive or PedidosYa.
```

Before sending, make sure that:

- `catalog_live` is on (Más → Catálogo in the admin) and the demo business
  has at least one approved, active benefit, so the reviewer doesn't see
  "Próximamente" (guideline 2.1).
- The demo driver's membership won't expire during review (give it a few
  months).
- The demo business has a staff PIN set (Admin → Comercios → Editar).
- The same accounts go into Play Console → App content → App access.

---

## Proposal: hide test businesses ("[PRUEBA]") from the public catalog

**Not built.** There is no flag or setting for test businesses today. The only
switches are `rp_businesses.is_active` (the admin's general pause, which also
signs out PIN devices and blocks redemptions) and `rp_settings.catalog_live`
(the whole catalog). Pausing the "[PRUEBA]" businesses by hand would work as
a stopgap, but it changes production data and leaves the store reviewer
without a business to try, so nothing was changed.

Proposed design, web and app together, for the user to approve:

1. Migration: `alter table rp_businesses add column is_test boolean not null
   default false;` and `alter table rp_profiles add column is_tester boolean
   not null default false;`. The admin marks each "[PRUEBA]" business as a
   test business in its editor (a switch next to "Pausar"); no name matching,
   which breaks as soon as someone renames a business.
2. Catalog queries skip test businesses unless the signed-in profile is a
   tester: `getBenefits` and `directoryData` in `lib/platform/data.ts` and
   `lib/platform/driver-screens.ts` (benefit list, detail, Comercios, map,
   featured rail on Inicio), plus the monthly summary in `lib/monthly.ts`.
   Because the phone app reads the same loaders through `/api/app/*`, the
   app follows without app changes.
3. Mark the store review demo accounts as testers, so the reviewer still sees
   the demo business while real drivers don't.
4. Business-side screens (scanner, Actividad, PIN) don't change: a test
   business keeps working for its own owner and staff.
5. Tests: one PGlite test that a non-tester doesn't get a test business's
   benefits and a tester does.

Order: apply the migration in production first, then push the code (as with
every migration).
