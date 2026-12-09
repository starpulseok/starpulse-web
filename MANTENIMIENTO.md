# Mantenimiento del sitio conjunto

## Desarrollo desde dos equipos

Usá Git, Node.js 22 y Python 3.9 o posterior. El sitio es estático. Cloná el repositorio en cada equipo y seleccioná `desarrollo`. Antes de editar, ejecutá `git status -sb`, `git fetch origin` y, con el árbol limpio, `git pull --ff-only origin desarrollo`. Revisá diferencias antes de integrar ramas divergentes. Los archivos sin commit solo están disponibles en el equipo donde se editaron. Después de las pruebas y la aprobación, subí el commit a `desarrollo` y sincronizá el segundo equipo. La integración a `main`, el etiquetado y la publicación requieren autorización independiente. Un push a desarrollo puede actualizar el preview de Pages.

## Dónde editar

| Contenido | Archivos y comprobación |
|---|---|
| Entrada y enlaces históricos | `index.html`, `entrada.css`, `entrada.js`. Conservá los fragmentos y el enlace alternativo sin JavaScript. |
| Servicios de KOLOSSUS | Editá las tarjetas HTML en `kolossus/index.html`. Conservá los identificadores usados por navegación, ciclo y orientador. Revisá la correspondencia con `guide.js` y los enlaces de consulta. |
| Categorías y actividades de Astra Pulse | Editá `astrapulse/index.html` y las interacciones en `explore.js`. Comprobá el catálogo, ambos perfiles, los anclajes, la comparación y el resumen del mensaje. |
| Textos y contacto | Actualizá el HTML visible y, si corresponde, títulos, metadatos y JSON-LD. Buscá el correo o número anterior en todo el proyecto. Actualizá enlaces directos, borradores y pruebas. Revisá `contacto.js`, `guide.js` y `explore.js`. Usá solo canales aprobados. |
| Imágenes | Conservá los originales y su procedencia. Ajustá dimensiones, texto alternativo, `srcset` y `sizes` según su uso. Registrá cada nuevo recurso público en `tools/publicacion.txt`. |
| Presentación compartida | `experience.css`, `motion.js`, `vendor/gsap/`. Al modificar el selector, verificá el logo activo centrado a todos los anchos, el único enlace a la otra empresa, los controles de 48 px y el desplazamiento de 700 ms en ambos sentidos. Conservá versiones compatibles, avisos de licencia y soporte de movimiento reducido. |

Serví desde la raíz con `python -m http.server 8000 --bind 127.0.0.1`. Para una revisión funcional, seguí la instalación de Playwright y la matriz de navegadores del [README](README.md#pruebas). Revisá teclado, foco, zoom, anchos móviles y alternativas sin JavaScript. Los mensajes comerciales se prueban hasta la preparación del borrador.

## Empaquetar un preview

Desde la raíz, elegí una revisión existente y una carpeta de salida privada, fuera del repositorio y de cualquier raíz servida por HTTP. El generador utiliza Git para leer los archivos de esa revisión. El inventario, el planificador y el verificador son los de la copia local de herramientas. Conservá también su revisión cuando se aprueben.

```powershell
$revision = '1318edfaf4c85b3d6480c816376fd2ad8fb664b0'
$salida = Join-Path $env:USERPROFILE 'Downloads/Paquetes-web'
python tools/publicar.py preview --ref $revision --salida $salida --montaje /starpulse-web/
```

Para ensayar en la raíz, repetí con `--montaje /`. Cada ejecución reserva un directorio independiente y muestra la ruta de `entrega`. Guardá juntos `sitio.zip`, `manifiesto.json` y `SHA256SUMS.txt`. El manifiesto registra revisión, modalidad, montaje, rutas, tamaños y SHA-256 de cada archivo. Los avisos de licencia de GSAP y ScrollTrigger viajan dentro de las bibliotecas locales. Solo se admiten los archivos públicos enumerados. Una revisión anterior que carezca de un recurso requerido necesita el inventario y las herramientas compatibles con esa revisión.

```powershell
$entrega = Read-Host 'Ruta de entrega impresa por el generador'
python tools/publicar.py verificar $entrega
if ($LASTEXITCODE) { throw 'Falló la verificación' }
Get-FileHash (Join-Path $entrega 'sitio.zip') -Algorithm SHA256
```

El verificador reconstruye la carga esperada desde Git, compara los bytes, revisa el listado ZIP, los destinos y fragmentos internos del HTML, los recursos referidos y las sumas externas. Custodiá una copia confiable del manifiesto y las sumas. Para probar el ZIP con navegador, extraelo en una carpeta vacía fuera del repositorio. Seleccioná esa carpeta en `SITE_TEST_ROOT`, configurá `SITE_TEST_PREFIX` con el montaje usado y ejecutá `node --test tests/site.test.cjs` con el entorno de Playwright del README. Quitá ambas variables al volver a probar fuentes.

## Preparar producción después de la aprobación

Acordá las tres URLs HTTPS terminadas en barra, la ubicación de la imagen social conjunta y el permiso de indexación. Prepará un JSON fuera de la raíz pública con las claves `entrada`, `kolossus`, `astrapulse` e `imagenConjunta`. Las primeras tres son URLs completas diferentes, que pueden compartir origen. La cuarta debe apuntar al archivo gráfico aprobado y accesible públicamente. El generador referencia esa imagen por URL. Comprobá su respuesta y contenido antes del lanzamiento.

```powershell
$config = Read-Host 'Ruta del JSON con URLs aprobadas'
node tools/plan-seo.cjs --config $config
python tools/publicar.py produccion --ref $revision --salida $salida --config-aprobada $config --autorizar-indexacion
```

Verificá la entrega con el mismo comando del preview. La copia de producción agrupa archivos por host, genera sitemap por montaje, robots en la raíz del origen y canónicas e imágenes sociales absolutas. El error 404 conserva noindex. La entrada y las dos páginas comerciales pueden indexarse. Revisá los enlaces entre dominios, las imágenes y sus permisos. Con otros sitios en el mismo origen, conciliá el robots.txt y el manejador 404 con el administrador antes de instalar archivos.

## Versionado y restauración

Registrá el cambio en [CHANGELOG.md](CHANGELOG.md). Reservá `v1.0.0` para el primer lanzamiento aprobado, `v1.0.1` para correcciones compatibles, `v1.1.0` para funciones compatibles y `v2.0.0` para cambios mayores de arquitectura o incompatibilidades. Para cada entrega, registrá la revisión completa del sitio y de las herramientas, el montaje, los resultados de pruebas y las sumas. Tras aprobar una versión, el tag anotado debe señalar exactamente el SHA probado.

Para restaurar, recuperá el paquete archivado con sus sumas y verificálo con su revisión de herramientas. Probalo en un entorno aislado con el mismo montaje. Conservá una copia de lo que se va a reemplazar y restaurá solo los archivos públicos propios de esa entrega con autorización del responsable. Volvé a comprobar rutas, 404, imágenes, contacto e indexación. Para recuperar código sin reescribir historial, usá una rama de revisión desde el SHA conocido o revertí el commit correspondiente en desarrollo y ejecutá las pruebas.

## Cierre de la auditoría 20A

Mediciones finales existentes de Lighthouse 13.5.0 sobre HTTP local. Cada celda de rendimiento y LCP presenta móvil / escritorio.

| Página | Rendimiento | LCP (s) |
|---|---|---|
| Entrada | 100 / 100 | 1,06 / 0,29 |
| KOLOSSUS | 99 / 100 | 2,16 / 0,56 |
| Star Pulse (medición histórica) | 99 / 100 | 1,89 / 0,47 |

En las seis mediciones finales, accesibilidad y buenas prácticas obtuvieron 100, SEO 63, CLS 0 y se registraron cero errores de consola. La única comprobación SEO fallida fue la de indexabilidad, esperada por el noindex del preview. Son mediciones de laboratorio, una por combinación en cada estado. La variación de red y equipo afecta los tiempos. La cobertura automática de accesibilidad y seguridad es parcial.

En Maximus quedan pendientes el ensayo en un montaje aislado, restauración, TLS, cabeceras, caché, compresión, MIME, 404 HTTP real, rutas históricas, coexistencia con XOOPS, disponibilidad de la imagen conjunta y rendimiento con la red y configuración efectivas. Revisá canónicas, robots, sitemap y directivas del servidor antes de autorizar la indexación.

## Migración de la ruta comercial

En el preview, `starpulse/index.html` deriva a la página comercial vigente. Con JavaScript conserva la consulta y el fragmento. Sin JavaScript ofrece un enlace al destino y otro a la sección del marcador.

Para el alojamiento definitivo, preparar dos coincidencias exactas en el origen anterior: `/starpulse/` y `/starpulse/index.html`. Ambas deben responder HTTP 301 hacia la URL comercial aprobada, conservando la consulta y sin añadir un fragmento al destino. Adaptar el prefijo si el sitio vive en un subdirectorio. Verificar el encabezado Location y los marcadores antes de habilitar la regla. La redirección HTTP queda pendiente de la aprobación del alojamiento.

En KOLOSSUS, mantené a Darío como primer destinatario en las tarjetas, el selector y los enlaces empresariales del HTML. Verificá los dos canales al elegir a Martín y preservá los enlaces individuales de las tarjetas. En Astra Pulse, mantené el WhatsApp de Martín y el correo comercial `astrapulse@kolossus.com.ar`. Al revisar el destinatario, comprobá los enlaces HTML, el atributo `data-email` del editor de contacto y el borrador que genera `explore.js`. Verificá los asuntos y cuerpos tanto en Empresa como en Persona. Actualizá el año de respaldo del HTML en ambos pies al cambiar de año. Al renovar las ilustraciones, documentá su procedencia en el README y revisá juntas las doce escenas para detectar repeticiones antes de exportarlas.

## Catálogo tecnológico de KOLOSSUS

Editá las categorías y tecnologías en `tools/tecnologias.json`. El campo opcional `state` requiere confirmación institucional y debe coincidir con uno de los cinco valores de `states`. Su ausencia significa pendiente de clasificación. El HTML público solo enumera las opciones.

Ejecutá `node tools/tecnologias.cjs` y después `node tools/tecnologias.cjs --check`. Conservá los nombres visibles y el orden editorial. Para incorporar un logo, verificá el uso permitido por su titular, revisá los elementos y atributos del SVG, guardalo en `kolossus/tecnologias/` y actualizá los créditos y el inventario. La página publicada utiliza el fragmento HTML ya generado.

En el catálogo, `visual` indica la decisión gráfica; `brandGuide` y `visualNote` documentan su fundamento. Para un logo se requieren también el archivo local, `assetSource` y `brandLink`. Usá `featured` para elegir las tecnologías visibles al inicio. Revisá las condiciones del titular antes de sustituir un recurso y conservá el nombre accesible en HTML. Los campos de procedencia y destino son referencias editoriales. El generador solo publica el nombre y el gráfico en la ficha.

El campo `concept` refiere a un dibujo de `conceptIcons`. El generador mantiene el HTML y el recurso local `kolossus/tecnologias/conceptos.svg`. La presencia de una marca en Simple Icons, Devicon o SVG Logos requiere comprobar también las condiciones del titular. Guardá la revisión gráfica separada de la clasificación institucional.

Para reproducir el cierre de 21C.9, comprobá las 24 pruebas y los 86 archivos del inventario del preview. Revisá tanto las tarjetas visibles como los desplegables sin JavaScript. Actualizá la matriz de experiencia únicamente cuando Darío confirme una clasificación.

## Encabezado y flecha del ciclo

Los enlaces del encabezado se definen una sola vez por marca. Hasta 50 rem, el control Menú usa el estado nativo de `details` para mostrar el panel asociado. En pantallas de menos de 31 rem, el control ocupa una segunda fila para conservar los tamaños táctiles de Inicio y de los logos. Sin scripts, el visitante puede abrir y cerrar el panel con el mismo control. Con scripts, comprobá además Escape, el cierre exterior, la selección de sección y el regreso por historial.

Como referencia del cierre de 21C.10, la altura del encabezado cerrado es de 103,4 px a 320, 390 y 430 px y de 55,4 px a 768 px, con el tamaño de texto predeterminado. Comprobá las 26 pruebas y los 86 archivos de publicación.

En el SVG del ciclo, la flecha de retorno se construye con la punta en el origen local y el eje horizontal como tangente. La traslación la lleva al punto superior del círculo y la rotación de −30° alrededor del centro la ubica entre las etapas 06 y 01. Si cambia el radio, revisá el punto superior y ejecutá la prueba geométrica en las seis etapas.

## Servicios y fichas de tecnologías (21C.12)

Mantené el mismo atributo `name="servicios-kolossus"` únicamente en las cinco tarjetas de servicios. Al alternarlas, verificá que cada consulta conserve su texto y los destinos de contacto. Probá también cerrar la única tarjeta abierta.

Cada ficha tecnológica muestra una imagen local o un símbolo del SVG compartido. Para sumar un logo, verificá que sus condiciones cubran la presentación sin hipervínculo. Registrá la fuente exacta, los avisos y la decisión en el catálogo y los créditos. Si el permiso depende de enlazar, conservá el nombre y el pictograma. Excluí del paquete los originales que ya no se exhiben. La referencia de cierre incluye 86 archivos públicos y 28 pruebas por motor. Al reproducir el respaldo, generá el preview desde el SHA aprobado y verificá el ZIP, el manifiesto y SHA256SUMS.txt con el comando del apartado de publicación. Las condiciones particulares de las siete fichas revisadas se mantienen en `visualNote`. La leyenda de GitHub identifica el uso comprobable de Actions en este sitio. Si se retira esa integración, revisá la ficha. Para los seis casos pendientes, `emphasizeName` aplica la tipografía institucional sin reproducir una marca.

La suite usa Playwright 1.56.1. El WebKit 26.0 local usa el port de Windows, mientras que Actions ejecuta los tres motores de la imagen Linux Noble con Node 22. En Windows, un documento mínimo con un enlace nativo seguido de un campo de texto enfocaba primero el campo. Con `tabindex="0"` en ese enlace, el primer Tab lo alcanza. La revisión 3314b41 reproducía la omisión en ambas marcas. Conservá el atributo del enlace «Saltar al contenido», su destino #contenido, el estilo de foco y la aserción del primer Tab. La prueba debe recorrer el teclado sin forzar el foco en el enlace.

## Identidades de las tecnologías

La referencia aprobada de 21C.11 comprende 27 pruebas y 90 archivos de publicación. Se usan 18 fichas con logotipo y 47 con símbolo conceptual. Dos fichas de Proxmox comparten el logo corporativo del kit oficial. El catálogo registra el criterio individual en `visualNote` y la guía del titular en `brandGuide`. Para validar una sustitución, verificá la identidad exacta del producto, las condiciones para el uso previsto y el enlace de destino. Guardá el original de referencia en `assetSource`, registrá la procedencia en créditos y agregá el archivo local al inventario. Regenerá el HTML y verificá la alineación con los desplegables abiertos y cerrados. La aprobación de una imagen y la validación de experiencia por Darío se registran por separado.
