# Playbook: destacar en el App Store

Resumen de la guía oficial de Apple **"App Store Asset Best Practices and
Resources"** y de sus páginas de especificaciones, leído el 16 de diciembre de
2026 y aplicado a RidePerks. Úsalo al preparar la ficha de cada app (RidePerks
y RidePerks Comercios). El texto de la ficha está en
[`store-listing.md`](store-listing.md); esto es lo visual.

Apple no pone fecha de actualización en estas páginas: vuelve a leerlas antes
de subir, sobre todo las medidas (algunas cifras de abajo salieron de un
resumen de la página y están marcadas *verificar*).

---

## 1. Qué piezas existen y dónde se ven

| Pieza | Dónde aparece | Cuántas |
| --- | --- | --- |
| Ícono | App Store, Spotlight, pantalla de inicio | 1 (se arma con Icon Composer, capas para Liquid Glass) |
| Capturas (screenshots) | Ficha de la app; hasta 3 en los resultados de búsqueda | Hasta 10 por tamaño de pantalla |
| Videos de la app (app previews) | Ficha; también en búsqueda | Hasta 3 por tamaño y por idioma |
| Encabezado de la ficha (product page header) | Arriba de la ficha, iOS 27 en adelante | 1 |
| Pieza de búsqueda (search results asset) | Pestaña Buscar | 1 (si no hay, se muestran videos y capturas) |
| Pieza universal | Sirve de encabezado y de pieza de búsqueda a la vez | 1 |
| Eventos (In-App Events) | Tarjeta y página del evento | Uno por evento |

En iOS 26 y anteriores la ficha sigue siendo ícono, capturas y videos. Las
piezas nuevas (encabezado, búsqueda, universal) son de iOS 27 en adelante.

## 2. Reglas para todas las piezas

**Prohibido en las imágenes y videos** (RidePerks cae fácil en varias):

- **Precios, descuentos y URLs.** Nada de "$15 al mes", "-20%" ni
  "rideperks.app" dentro de las imágenes. Ojo: nuestras pantallas muestran
  precios y descuentos ("-$0.10/gal", "$15"). Para las capturas, elige
  pantallas donde el precio no sea el protagonista, o usa beneficios sin
  monto visible. *(La regla es sobre el texto de marketing de la pieza; una
  captura real de la app con un precio pequeño suele pasar, pero no lo
  pongas como titular.)*
- Logos o nombres de otras plataformas: **nada de Uber, inDrive, PedidosYa**
  ni capturas de esas apps, y nada de Android.
- Premios o afirmaciones que no se pueden comprobar ("la app #1 de
  Panamá"), y nunca los sellos de Apple (App del Día, Editor's Choice).
- Símbolos de copyright.
- Todo debe ser apto para **4+**, aunque la app tenga otra clasificación.

**Lo que sí piden:**

- Que muestre lo que la app hace de verdad (guía 2.3, metadatos exactos).
- **Un solo punto de atención por pieza**, composición limpia.
- **Texto corto**, de frase, que sume a la imagen y no la describa. Tiene que
  leerse también en tamaño pequeño (en búsqueda las capturas se ven chicas).
- Lo importante **al centro y dentro del área segura**: los bordes se
  recortan según el dispositivo y la orientación.
- **Un mismo estilo en todas**: paleta, tipografía y tono iguales. Para
  nosotros: el azul `#0066CC`, el navy y la tipografía del brand book de
  Patty (#34) cuando llegue.
- Imágenes inclusivas y **localizadas**: cada idioma con su texto (por ahora
  solo español).
- Revisar cada pieza en la **herramienta de vista previa de la ficha** de App
  Store Connect, en modo claro y oscuro, antes de publicarla.

## 3. Capturas (lo más importante para nosotros)

- **Cuentan una historia en orden**: lo más fuerte primero, porque en
  búsqueda solo se ven las 3 primeras.
- Muestran la app **en uso**, no pantallas de bienvenida ni de "Próximamente".
- No gastes una captura entera en un llamado a la acción ni en premios.
- Formato: JPEG o PNG, **sin transparencia (sin canal alfa)**.
- Mínimo 1 y hasta 10 por tamaño. Si la interfaz es igual en todos los
  tamaños, basta con subir la resolución más alta y App Store Connect la
  reduce.
- Tamaño obligatorio: **iPhone con Dynamic Island**. La de 6.9"
  (**1320 × 2868**, o 1290 × 2796) cubre los demás iPhone. iPad solo si la
  app corre en iPad (las nuestras son solo iPhone).
- **iPhone Duo:** Apple pedirá capturas de iPhone Duo a las apps que se
  envíen desde **abril de 2027** (la página de especificaciones lo liga a
  compilar con el SDK de iOS 27.1 o posterior; confirmar cuál aplica al
  enviar). Medidas *(verificar)*: pantalla exterior 1398 × 2034, interior
  2007 × 2853. Subirlas agrega el distintivo "iPhone Duo" en la ficha.

**Propuesta de orden para RidePerks (conductores), 5 o 6 capturas:**

1. Inicio con el ahorro del mes ("Tu trabajo rinde más").
2. El código QR listo para mostrar ("Muestra tu código y ahorra").
3. Beneficios por categoría.
4. Comercios cerca, con dirección y horario.
5. Recompensas y puntos.
6. Verificado y seguro (el sello de verificado).

**RidePerks Comercios, 4 o 5:** Escanear, la vista previa antes de confirmar,
Actividad con resultados, Beneficios, PIN para el personal.

Datos de las capturas: ficticios pero realistas (guía 2.3.9), sin
"[PRUEBA]", sin nombres o teléfonos de personas reales. La cuenta de prueba
(Ana, en el API falso) sirve para esto.

## 4. Videos (app previews)

- **Sin sonido por defecto**: tiene que entenderse en silencio. Si lleva
  música, un loop corto sin golpes fuertes.
- **El primer cuadro (poster frame) tiene que funcionar solo**: por defecto
  Apple toma el segundo 5; elígelo a propósito.
- Empieza fuerte (la propuesta de valor en los primeros segundos), sin cortes
  rápidos, y que **vuelva al inicio sin salto** (se repiten solos).
- Usa la **interfaz real** de la app, con principio, medio y fin.
- Especificaciones: 15 a 30 s, hasta 500 MB, .mov/.m4v/.mp4 (H.264) o ProRes
  422 HQ, máximo 30 fps, audio estéreo AAC 256 kbps. Resolución para iPhone
  moderno: **886 × 1920** vertical *(verificar)*. Apple tarda hasta 24 h en
  procesarlos.
- Los videos siempre aparecen **antes** que las capturas.

Para RidePerks: el flujo de 15 a 30 s es generar el código → el comercio lo
escanea → "Beneficio confirmado". No es el mismo video del revisor (ese es
de 60 a 90 s y va en las notas, ver `store-listing.md`).

## 5. Encabezado, búsqueda y pieza universal (iOS 27+)

Opcionales, pero dan mucha presencia. Usa las **plantillas de Apple**
(Figma, Photoshop, Pixelmator o Sketch, en la misma página de Apple), que ya
marcan el área segura.

| Pieza | Proporción y tamaño | Formato | Área segura *(verificar)* |
| --- | --- | --- | --- |
| Encabezado (imagen) | 21:9, 3840 × 1646 | PNG | 1646 × 661 |
| Búsqueda (imagen) | 3:2, de 1920 × 1280 a 3840 × 2560 | JPEG o PNG | 2168 × 1030 |
| Universal | 16:9, 5244 × 2950 | PNG | 1402 × 962 |
| Encabezado o búsqueda (video) | Las mismas proporciones, 5 a 30 s, 30 o 60 fps | .mov, .m4v, .mp4 | — |

- **Encabezado:** una sola idea, pensada para alguien que nunca oyó de
  RidePerks.
- **Búsqueda:** que se entienda al instante para qué sirve la app, con
  interfaz o contenido real.
- Los videos en búsqueda van siempre sin sonido.

## 6. Eventos (In-App Events), para después del lanzamiento

Útiles cuando entre una categoría nueva o una gasolinera ("Major Update",
"Special Event"). Tarjeta 16:9 y detalle 9:16 (de 1920 × 1080 a
3840 × 2160, hasta 500 MB), mismo estilo en ambas, sin repetir lo que ya
dice la etiqueta del evento.

## 7. Herramientas de Apple que conviene usar

- **Vista previa de la ficha** en App Store Connect (modo oscuro, cada
  dispositivo, iPhone Duo, páginas personalizadas).
- **Asset Library:** se suben y aprueban piezas antes de usarlas.
- **Custom product pages:** fichas distintas por público (por ejemplo, una
  para taxistas y otra para repartidores) con su propio enlace.
- **Product page optimization:** pruebas A/B de ícono, capturas y videos.
- Plantillas de encabezado y búsqueda; Icon Composer para el ícono.

## 8. Lista para el día de subir

- [ ] Brand book aplicado (#34): ícono final hecho en Icon Composer.
- [ ] Capturas de 6.9" (1320 × 2868) de las dos apps, sin alfa, en el orden
      de la sección 3, con la cuenta de prueba y sin "[PRUEBA]" (#48).
- [ ] Ninguna pieza tiene precio, descuento, URL, logo de otra plataforma,
      premio ni copyright como texto de marketing.
- [ ] Textos cortos, legibles en pequeño, dentro del área segura.
- [ ] Un video de 15 a 30 s por app (opcional, recomendado), que se entienda
      sin sonido y con un buen primer cuadro.
- [ ] Encabezado o pieza universal hechos con las plantillas de Apple
      (opcional, iOS 27+).
- [ ] Capturas de iPhone Duo si se envía desde abril de 2027 o con el SDK de
      iOS 27.1.
- [ ] Todo revisado en la vista previa de App Store Connect, claro y oscuro.
- [ ] Las capturas coinciden con la versión que se envía (guía 2.3).

## Fuentes

- [App Store Asset Best Practices and Resources](https://developer.apple.com/app-store/asset-best-practices/)
- [Creative assets specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications/)
- [Screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications)
- [App preview specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/app-preview-specifications)
- [What's New on the App Store](https://developer.apple.com/app-store/whats-new/)
