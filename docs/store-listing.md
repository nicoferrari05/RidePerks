# RidePerks: store listing drafts

Drafts for the first App Store and Google Play submission. Since December 3,
2026 there are **two apps** built from one codebase (`mobile/`, variant set by
`APP_VARIANT`), and each needs its own listing, screenshots, privacy answers,
demo account and review in both stores:

| App | For | iOS bundle id / Android package | EAS profiles |
| --- | --- | --- | --- |
| **RidePerks** | Drivers and delivery riders | `app.rideperks` | `production` |
| **RidePerks Comercios** | Business owners, their staff and the business PIN | `app.rideperks.comercios` | `production-comercios` |

Store copy is in Spanish (tuteo); the App Review notes are in English. Paste
them into App Store Connect and the Play Console, and adjust before sending.

Rules these drafts follow:

- No "Uber", "InDrive" or "PedidosYa" in the name, subtitle, keywords or
  short description (App Store guideline 5.2). The full description names
  them only to say RidePerks is not affiliated with them.
- No mention of Android in the App Store copy, nor of iPhone in Play's.
- No promise about how many businesses or benefits there are: the catalog is
  still filling up.
- Demo credentials go **only** into App Store Connect and the Play Console,
  never into this file or any other file in the repo (it is public).
- Prices: $15 a month or $150 a year, as in `lib/payments/yappy-protocol.ts`.
  Rewards numbers come from `lib/platform/rewards.ts`; the copy below avoids
  quoting them so it doesn't drift.

Character counts were checked when written (December 4, 2026); check again
after any edit.

---

## 1. RidePerks (drivers)

### Name (App Store, 30 max; Google Play title, 30 max)

The store name carries the search words people type (December 15, 2026):
both stores weigh the title most, and a bare "RidePerks" only matches
people who already know us. The icon on the phone still says "RidePerks"
(`app.config.ts`); only the listing changes.

```
RidePerks: Ahorro Conductores
```

(29 characters.) Keep categories out of the name and subtitle until the
catalog has them: on December 15, 2026 the only affiliated business is a
maintenance one, and a name like "Descuentos Gasolina" would promise
something the app doesn't have yet (guideline 2.3.1, accurate metadata).

### Subtitle (App Store, 30 max)

```
Descuentos taxi y repartidores
```

(30 characters.) With the name, Apple indexes: ahorro, conductores,
descuentos, taxi, repartidores.

### Keywords (App Store, 100 max, commas without spaces)

Don't repeat the name or the subtitle words: Apple already indexes them.
Categories are fine here (not shown to people).

```
delivery,chofer,taxista,gasolina,combustible,taller,llantas,comida,beneficios,cupones,panamá
```

(92 characters.)

### Short description (Google Play, 80 max)

Google Play has no keywords field: it reads the title, this line and the
full description, so the search words go here too.

```
Descuentos para conductores, taxistas y repartidores en Panamá: taller y más.
```

(77 characters.)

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
• Tu código en dos toques: tus últimos beneficios y tus favoritos están arriba en Inicio.
• Un mapa con los comercios, sus horarios y cómo llegar, y la opción de ordenarlos por cercanía.
• Tu ahorro del mes y el total, siempre al día.
• Recompensas: puntos por usar beneficios, renovar e invitar a otros conductores, que cambias por días de membresía gratis.
• Favoritos, búsqueda y filtros por categoría o por lo que está abierto ahora.
• Avisos de tu cuenta: verificación, pagos, beneficios usados y renovación.
• Funciona con mala señal: la app guarda las últimas listas que viste.
• ¿Falta un comercio? Pídelo desde la app y hablamos con él.

MEMBRESÍA
Puedes crear tu cuenta, verificarte y ver los beneficios sin pagar. Para usar los descuentos en los comercios necesitas la membresía, mensual o anual. Se paga con Yappy y no tiene cargos automáticos: tú decides cuándo renovar. Cada pago tiene su recibo.

¿TIENES UN COMERCIO?
Descarga RidePerks Comercios para recibir a los conductores con descuento.

TU PRIVACIDAD
No vendemos tus datos, no mostramos publicidad y no te rastreamos para anuncios. Puedes eliminar tu cuenta cuando quieras desde la app.

RidePerks es un servicio independiente. No está afiliado a Uber, InDrive ni PedidosYa.
```

### Store fields

| Field | Value |
| --- | --- |
| Category | Estilo de vida (Lifestyle), both stores |
| Primary language | Español (México) in App Store Connect; es-419 in Play |
| SKU (App Store) | `rideperks-ios` |
| Support URL | `https://rideperks.app` (footer: Contáctanos) |
| Marketing URL | `https://rideperks.app` |
| Privacy policy URL | `https://rideperks.app/privacidad` |
| Account deletion URL (Play) | `https://rideperks.app/eliminar-cuenta` |
| Age rating | Answer both questionnaires honestly: no violence, gambling, mature themes or user-to-user chat. The service is for adults (see the terms). |

### App Privacy (App Store) / Data safety (Play)

Drafted from what the code does; confirm before submitting. Nothing is used
for tracking, nothing is sold, and no analytics or ads SDK is in the app, so
there is no tracking prompt (ATT). Since December 4, 2026 the server sends a
few account steps to PostHog for the funnel (#28): sign-up, verification sent
and approved, membership paid, benefit used. They carry only the internal
account id (no name, email or phone), so they are declared as product
interaction for analytics, linked to the person. PostHog acts as RidePerks'
service provider: on Play that is not "shared". Sentry (error reports, since December
15, 2026) is a service provider too, and its reports carry nothing that links
them to a person, so they are "not linked" on Apple.

| Data | Collected | Linked to the person | Purpose |
| --- | --- | --- | --- |
| Name, email, phone (WhatsApp) | Yes | Yes | App functionality, account |
| Photos (verification screenshot, only the one the driver picks) | Yes | Yes | App functionality (verification); deleted after review |
| Purchase history (membership payments) | Yes | Yes | App functionality |
| Other usage data (benefits used, favorites, ratings, points) | Yes | Yes | App functionality |
| Product interaction (sign-up, verification, payment, benefit used; Play: "App interactions") | Yes | Yes (internal account id only) | Analytics |
| Customer support (help messages, business requests) | Yes | Yes | App functionality |
| Device ID (push notification token, iPhone) | Yes | Yes | App functionality (notifications) |
| Crash data and other diagnostic data (error reports sent to Sentry: what failed, phone model, system and app version; no IP, account id or screenshots. Play: "Crash logs" and "Diagnostics") | Yes | **No** | App functionality |
| Precise or coarse location | **No**: used on the device only to sort businesses, never sent | | |
| Contacts, browsing history, financial info (cards, bank) | No | | |

Play also asks: data is encrypted in transit (HTTPS), and people can ask for
deletion (in the app, and at `/eliminar-cuenta`).

### App Review notes (English, App Store Connect → App Review Information)

Fill the bracketed placeholders in App Store Connect only. Never commit real
credentials.

```
WHAT RIDEPERKS IS
RidePerks is a discount club for ride-hailing and delivery drivers in Panama. Drivers get in-person discounts at partner businesses (gas stations, mechanics, restaurants, health services). The business scans the driver's one-time QR code at the counter and applies the discount on the spot. Businesses use a separate app, RidePerks Comercios, submitted on its own.

PAYMENTS (GUIDELINE 3.1.3(e))
The paid membership gives access to discounts that are used in person, at physical businesses in Panama: fuel, food, car maintenance and health services. It does not unlock any digital content, feature or functionality inside the app; the app is how the driver finds a business and shows the code at the counter. Because it is a real-world service, it is paid with Yappy (Banco General's payment service in Panama) and not with In-App Purchase, as allowed by guideline 3.1.3(e). The membership screen says this plainly ("Te da acceso a los descuentos que usas en persona en los comercios aliados"). There are no automatic renewals. Rewards points are earned by using benefits, renewing and inviting drivers, and can only be exchanged for free membership days; they cannot be bought.

DEMO ACCOUNT
The reviewer does not need to pay or verify anything: this driver account is already verified and has an active membership.
   Email: [DRIVER_DEMO_EMAIL]
   Password: [DRIVER_DEMO_PASSWORD]

HOW TO TRY IT
1. Sign in. Inicio shows the savings, quick access to recent and saved benefits, and Recompensas.
2. Open Beneficios, choose a benefit and tap "Generar mi código". A QR code appears (valid for 2 minutes, single use); the screen stays on and at full brightness while it shows.
3. The business confirms it with the RidePerks Comercios app; the use then appears in Actividad. A short video of the whole flow: [VIDEO_URL]
4. Long-press the app icon: "Mostrar mi código" opens the last benefit used with its code ready.

PERMISSIONS
- Photos: only when the driver picks the verification screenshot, through the system photo picker.
- Location (optional, while in use): only when the driver taps the option to sort businesses by distance. It is used on the device and never sent to our servers.
- Notifications: asked after sign-in, for account notices (verification, payments, renewal, benefits used).

ACCOUNT DELETION
Cuenta → "Eliminar mi cuenta". Public instructions: https://rideperks.app/eliminar-cuenta

RidePerks is an independent service and is not affiliated with Uber, InDrive or PedidosYa.
```

---

## 2. RidePerks Comercios (businesses)

No payments happen in this app: businesses don't pay RidePerks through it,
so guideline 3.1 doesn't come up.

### Name (App Store, 30 max; Google Play title, 30 max)

```
RidePerks Comercios
```

(19 characters.)

### Subtitle (App Store, 30 max)

```
Clientes que manejan a diario
```

(29 characters.) Alternative: `Para comercios aliados` (22).

### Keywords (App Store, 100 max, commas without spaces)

```
negocio,clientes,escanear,qr,ventas,fidelidad,conductores,taxi,delivery,panamá,descuento,canje
```

(94 characters.)

### Short description (Google Play, 80 max)

```
Escanea el código del conductor, aplica su descuento y mide tus ventas.
```

(71 characters.)

### Promotional text (App Store, 170 max, optional)

```
Recibe a conductores y repartidores con descuento: escaneas su código, aplicas el beneficio y ves cuántos clientes y ventas te trajo RidePerks.
```

(143 characters.)

### Full description (both stores, 4000 max)

```
RidePerks Comercios es la app para los comercios aliados de RidePerks, el club de beneficios para conductores y repartidores de apps de transporte y delivery en Panamá. Ellos manejan todo el día y gastan en combustible, comida, taller y salud: con RidePerks eligen tu comercio.

CÓMO FUNCIONA
1. El conductor te muestra su código QR de un solo uso.
2. Lo escaneas con la app (o escribes el código de 6 caracteres) y ves el beneficio antes de confirmarlo.
3. Confirmas, aplicas el descuento y el uso queda registrado.

QUÉ PUEDES HACER
• Escanear y confirmar usos en segundos, con tu cuenta o con el PIN del comercio.
• Ver tus resultados: usos por período, conductores nuevos y los que volvieron, y las ventas que anotas.
• Descargar tu actividad en CSV.
• Proponer beneficios nuevos, cambios, pausas o retiros, que el equipo de RidePerks aprueba. El nombre y la descripción de un beneficio los cambias al instante.
• Administrar tu horario, logo, fotos y al personal autorizado.
• Recibir avisos cuando se aprueba un beneficio o un cambio de tus datos.

TU PERSONAL
Invita a tu equipo con su propia cuenta (pegan tu invitación al entrar), o comparte el PIN del comercio para que confirmen usos sin crear una cuenta. Solo el dueño ve los resultados y cambia los datos del comercio.

PRIVACIDAD
Al confirmar un código ves el nombre del conductor y el beneficio a aplicar; nunca su correo ni su teléfono. No vendemos datos ni mostramos publicidad.

RidePerks es un servicio independiente. No está afiliado a Uber, InDrive ni PedidosYa.
```

### Store fields

| Field | Value |
| --- | --- |
| Category | Negocios (Business), both stores |
| Primary language | Español (México) in App Store Connect; es-419 in Play |
| SKU (App Store) | `rideperks-comercios-ios` |
| Support URL | `https://rideperks.app` |
| Marketing URL | `https://rideperks.app` (businesses' section: "¿Tienes un comercio?") |
| Privacy policy URL | `https://rideperks.app/privacidad` |
| Account deletion URL (Play) | `https://rideperks.app/eliminar-cuenta` |
| Age rating | Same answers as the drivers' app. |

### App Privacy (App Store) / Data safety (Play)

| Data | Collected | Linked to the person | Purpose |
| --- | --- | --- | --- |
| Name, email, phone of the owner and staff | Yes | Yes | App functionality, account |
| Photos (logo and business photos the owner picks) | Yes | Yes | App functionality; shown to drivers |
| Other user content (business data, benefit proposals, purchase amounts noted at the counter) | Yes | Yes | App functionality |
| Customer support (messages sent from Escríbenos) | Yes | Yes | App functionality |
| Product interaction (account sign-up, sent to PostHog with the internal account id only; Play: "App interactions") | Yes | Yes | Analytics |
| Device ID (push notification token, iPhone) | Yes | Yes | App functionality (notifications) |
| Crash data and other diagnostic data (error reports sent to Sentry: what failed, phone model, system and app version; no IP, account id or screenshots. Play: "Crash logs" and "Diagnostics") | Yes | **No** | App functionality |
| Camera | Used only to read QR codes on the device; no images are stored or sent | | |
| Location, contacts, financial info | No | | |

### App Review notes (English)

```
WHAT THIS APP IS
RidePerks Comercios is the business side of RidePerks, a discount club for ride-hailing and delivery drivers in Panama. A partner business uses it to scan a driver's one-time QR code at the counter and confirm the discount, see results, propose benefits and manage its details and staff. Drivers use the separate RidePerks app. There are no purchases in this app.

DEMO ACCESS
1) Business owner (full access)
   Start screen → "Iniciar sesión"
   Email: [BUSINESS_DEMO_EMAIL]
   Password: [BUSINESS_DEMO_PASSWORD]
2) Staff PIN (staff of the same business, no account needed; scanning only)
   Start screen → "Entrar con PIN" (letters and numbers; not case-sensitive)
   PIN: [STAFF_DEMO_PIN]

HOW TO TRY A REDEMPTION
A driver code is needed to scan. On a computer, open https://rideperks.app/login, sign in with the demo driver ([DRIVER_DEMO_EMAIL] / [DRIVER_DEMO_PASSWORD]), open Beneficios, choose the demo business's benefit and click "Generar mi código". Then, in this app, the "Escanear" tab opens the camera: scan the QR code on the computer screen, check the preview and confirm. If the camera can't read it, tap "¿Falla la cámara? Escribe el código" and type the 6-character code shown under the QR. The use appears in Actividad. A short video of the flow: [VIDEO_URL]

PERMISSIONS
- Camera: only on the "Escanear" screen, to read the driver's QR code. Nothing is recorded or stored.
- Photos: only when the owner picks the business logo or photos, through the system photo picker.
- Notifications: asked after sign-in, for review results and account notices.

ACCOUNT DELETION
Cuenta → "Eliminar mi cuenta". Public instructions: https://rideperks.app/eliminar-cuenta

RidePerks is an independent service and is not affiliated with Uber, InDrive or PedidosYa.
```

---

## Before sending either app

- `catalog_live` is on (Más → Catálogo in the admin) and the demo business
  has at least one approved, active benefit, so the reviewer doesn't see
  "Próximamente" (guideline 2.1).
- The demo driver's membership won't expire during review (give it a few
  months), and the demo driver is a tester if the demo business is marked
  as a test business.
- The demo business has a staff PIN set (Admin → Plataforma → Comercios →
  the business → PIN para escanear; «Sugerir» makes one).
- The same accounts go into Play Console → App content → App access, for
  each app.
- Screenshots per app: iPhone 6.9" (1320 × 2868) and Android phone, with
  realistic data and no "[PRUEBA]" (issue #48, after the brand book).
- If Apple rejects the drivers' app over payments, the server switch in
  `lib/payments/app-payments.ts` (plan B, issue #45) hides the payment in
  the iPhone app without a new build; read its comment first.

---

## Test businesses ("[PRUEBA]") are hidden from drivers

Built on December 3, 2026 (`supabase/migrations/202612040002_test_businesses.sql`,
applied in production):

- `rp_businesses.is_test`: Admin → Plataforma → Comercios → the business →
  "Comercio de prueba". A test
  business disappears from Beneficios, Comercios, the map and Inicio for
  every driver who isn't a tester, and a code can't be generated for its
  benefits. It keeps working for its own owner, staff and PIN.
- `rp_profiles.is_tester`: Admin → Plataforma → Cuentas → the account →
  "Comercios de prueba". Turn it on for the team and for the store review demo driver, so
  the reviewer can still try the demo business.
- The monthly summary email leaves test businesses out of its numbers.

Before sending to review: mark every "[PRUEBA]" business as a test business,
mark the demo driver as a tester, and consider giving the demo business a
plain name (for example "Café Demo RidePerks"): a reviewer who sees
"[PRUEBA]" may read it as placeholder content (guideline 2.1). Real drivers
should see real businesses only.
