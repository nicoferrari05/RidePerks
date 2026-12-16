<div align="center">

<a href="https://rideperks.app"><img src="public/share-rideperks.jpg" alt="RidePerks" width="100%"></a>

# Tu trabajo rinde más.

La plataforma de beneficios y descuentos para conductores<br>
y motorizados de apps de transporte y delivery en Panamá.

[![Validate RidePerks](https://github.com/nicoferrari05/RidePerks/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/nicoferrari05/RidePerks/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-0B1220)
![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-0B1220)
![TypeScript](https://img.shields.io/badge/TypeScript-6-0066CC)
![Supabase](https://img.shields.io/badge/Supabase-Postgres-3D8FE0)

**[rideperks.app](https://rideperks.app)**

</div>

---

RidePerks conecta a los conductores y motorizados con descuentos en comercios
locales: combustible, comida, mantenimiento y salud. Este repositorio contiene
el producto completo: el sitio público, la plataforma web y las dos apps
nativas.

<table>
  <tr>
    <td width="25%"><img src="public/brand/screens/ios-inicio.png" alt="Inicio: ahorro del mes"></td>
    <td width="25%"><img src="public/brand/screens/ios-beneficios.png" alt="Lista de beneficios"></td>
    <td width="25%"><img src="public/brand/screens/ios-qr.png" alt="Código QR de un solo uso"></td>
    <td width="25%"><img src="public/brand/screens/ios-aviso.png" alt="Aviso de beneficio usado"></td>
  </tr>
  <tr>
    <td align="center">Inicio</td>
    <td align="center">Beneficios</td>
    <td align="center">Código QR</td>
    <td align="center">Avisos</td>
  </tr>
</table>

<p align="center"><sub>Pantallas de ejemplo, con comercios y montos de muestra.</sub></p>

## Qué incluye

| Parte | Para quién | Qué hace | Estado |
| --- | --- | --- | --- |
| **Sitio público** | Visitantes | Landing, planes, Sobre nosotros y páginas de descuentos por categoría | En línea |
| **Plataforma web** | Conductores | Beneficios con QR, ahorro, recompensas, historial, verificación y membresía | En línea, catálogo por lanzar |
| **Plataforma web** | Comercios | Escáner, PIN para el personal, beneficios, horarios y estadísticas | En línea |
| **Administración** | Equipo | Verificaciones, comercios, revisiones, pagos, anuncios y usos en vivo | En línea, solo web |
| **App RidePerks** | Conductores | Lo mismo que la web, más avisos push (iPhone) y mapa (iPhone) | Lista, aún no está en las tiendas |
| **App RidePerks Comercios** | Dueños, personal y PIN | Escáner, beneficios y cuenta del comercio | Lista, aún no está en las tiendas |

## Cómo funciona

1. El conductor crea su cuenta, verifica que maneja y activa su membresía.
2. Elige un beneficio y la app genera un código QR de un solo uso.
3. El comercio lo escanea, revisa el beneficio y confirma.
4. El uso y el ahorro quedan registrados en la cuenta del conductor.

## Tecnología

| Capa | Herramientas |
| --- | --- |
| **Web** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| **Apps iOS y Android** | React Native, Expo SDK 58, Expo Router, EAS (un solo código para las dos apps) |
| **Datos** | Supabase: Postgres, autenticación y almacenamiento; migraciones con la CLI de Supabase |
| **Pagos** | Yappy, con renovación manual |
| **Correo** | Resend |
| **Avisos push** | Expo Notifications (iPhone) |
| **Mapas** | MapLibre con OpenFreeMap (web), Apple Maps (iPhone); Android pendiente |
| **Errores** | Sentry, sin datos personales |
| **Analítica** | PostHog, sin cookies y solo en páginas públicas |
| **Hosting** | Vercel |
| **Pruebas** | node:test con PGlite y Playwright, en GitHub Actions en cada cambio |

## Arquitectura

La web y las apps comparten las mismas reglas y la misma base de datos. El
navegador y el teléfono nunca acceden directamente a las tablas: todo pasa por
el servidor.

```mermaid
flowchart LR
  web["Web<br/>sesión con cookie"] --> rules
  app["Apps iOS y Android<br/>token de acceso"] --> api["/api/app"]
  api --> rules["lib/platform<br/>reglas compartidas"]
  rules --> db[("Supabase")]
  rules --> yappy["Yappy"]
  rules --> mail["Resend"]
  rules --> push["Avisos push"]
  web -.-> sentry["Sentry"]
  app -.-> sentry
```

La línea punteada son los reportes de errores: llegan a Sentry sin usuario,
sin dirección IP y con correos y códigos borrados.

## Empezar

Necesitas **Node.js 24** y un proyecto de Supabase **solo para desarrollo**.

### Web

1. Instala las dependencias y crea tu archivo de configuración:

   ```bash
   npm ci
   cp .env.local.example .env.local
   ```

2. Completa `.env.local`. Para empezar bastan las variables de Supabase,
   `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` y `SITE_URL`. El archivo de ejemplo
   explica cada una.

3. Prepara la base de datos en el SQL Editor de Supabase: ejecuta
   [`supabase/schema.sql`](supabase/schema.sql) y luego cada archivo de
   [`supabase/migrations/`](supabase/migrations), en orden.

4. Inicia el servidor y abre [localhost:3000](http://localhost:3000):

   ```bash
   npm run dev
   ```

> [!WARNING]
> No uses las llaves de producción en desarrollo y nunca subas `.env.local`.

### Apps iOS y Android

Con la web corriendo y el teléfono en la misma red Wi-Fi:

```bash
cd mobile
npm ci
npx expo start
```

Escanea el código con Expo Go. Más detalles en
[`mobile/README.md`](mobile/README.md).

## Pruebas

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

GitHub Actions corre todo esto, más las pruebas de navegador, en cada cambio
a `main`. Para correr las pruebas de navegador en tu computadora, necesitas
un servidor en el puerto 3100:

```bash
npm start -- --port 3100
npm run test:e2e
```

Para las apps, dentro de `mobile/`:

```bash
npx tsc --noEmit
npx expo lint
```

## Estructura

```text
app/              Rutas web: sitio, conductor, comercio, admin y API
  api/app/        API de las apps nativas
components/
  site/           Sitio público
  platform/       Plataforma web
  ui/             Componentes compartidos
lib/
  platform/       Reglas del producto, compartidas por la web y las apps
  payments/       Membresías y Yappy
mobile/           Apps de iOS y Android (RidePerks y RidePerks Comercios)
supabase/         Esquema, migraciones y plantillas de correo
tests/            Pruebas de base de datos, seguridad, pagos y navegador
```

## Documentación

| Documento | Contenido |
| --- | --- |
| [YAPPY.md](YAPPY.md) | Pagos y membresías |
| [docs/merchant-access.md](docs/merchant-access.md) | Comercios, personal y accesos |
| [mobile/README.md](mobile/README.md) | Desarrollo de las apps |

> [!IMPORTANT]
> Cada cambio en `main` se publica automáticamente en producción. Los cambios
> para conductores o comercios se hacen en la web **y** en las apps.

## Derechos reservados

© 2026 RP Ventures, S.E.P. Todos los derechos reservados. Este repositorio
es público solo para que se pueda leer y revisar. No se otorga ninguna
licencia: no se permite copiar, modificar, distribuir ni usar este código,
total o parcialmente, sin autorización escrita de RP Ventures, S.E.P. Lo
mismo aplica a la marca RidePerks, el logo y las imágenes. Ver
[LICENSE](LICENSE).

## Contacto

[rideperks.app](https://rideperks.app) · [soporte@rideperks.app](mailto:soporte@rideperks.app)

<sub>RidePerks es un servicio independiente. No está afiliado a Uber, Uber Eats, InDrive, PedidosYa ni a ninguna otra plataforma.</sub>
