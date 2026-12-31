
# Llanos Clean

## Deploy en Vercel

La tienda estática se genera en `dist` y todas las rutas `/api/*` las atiende `api/[...path].ts`.
Para que catálogo, panel, pedidos y movimientos funcionen en producción:

1. Conectá al proyecto de Vercel un almacén **privado** de Vercel Blob. Las funciones leen y escriben ahí usando las credenciales que Vercel asigna al proyecto.
2. En las variables de entorno de Vercel configurá `ADMIN_USER`, `ADMIN_PASSWORD_HASH` y `SESSION_SECRET`. El hash se genera localmente con `pnpm run hash:admin-password`; `SESSION_SECRET` debe ser aleatoria y tener al menos 32 caracteres. Configurá también `TRUST_PROXY=true` para que el servidor reconozca correctamente las solicitudes que pasan por Vercel.
3. Volvé a desplegar el proyecto.

Al iniciar el Blob por primera vez, el catálogo se crea a partir de `server/data/products.json`. Los pedidos, ajustes y movimientos comienzan vacíos. El archivo local `server/data/db.json` no se sube ni se migra automáticamente porque puede contener datos personales de clientes. El desarrollo local continúa usando los archivos JSON locales.

## Seguridad

- **Nunca** subas tokens ni contraseñas al repositorio, ni siquiera en `.env.example`: este repositorio es público. `BLOB_READ_WRITE_TOKEN` lo crea Vercel al conectar el Blob al proyecto; para desarrollo local ponelo en `.env.local`.
- Si un token se subió por error, **rotalo** (Vercel > Storage > tu Blob > regenerar token) y recién después borralo del archivo: sacarlo del código no alcanza, queda en el historial de Git.
- Los pedidos guardados incluyen datos de clientes (nombre, celular y dirección). Mantené el Blob en modo **privado**.

## Fotos y videos

En **Panel > Productos** cada producto puede tener una foto y un video; en **Configuración** se cambia el logo. Se elige un archivo de la computadora o el celular, o se pega un link `https://…`.

- Las fotos se achican y convierten en el navegador antes de subir. Los videos (MP4 o WebM, hasta 50 MB) se suben tal cual.
- En Vercel los archivos van al mismo Blob privado, en `llanos-clean/media/`, y se muestran con links firmados. No hay que configurar nada más.
- En desarrollo local quedan en `server/data/uploads/`, que no se sube al repositorio.
- El respaldo JSON guarda las rutas, no los archivos. Al reemplazar una foto, la anterior queda en el Blob: se puede borrar desde Vercel > Storage.

Sin foto, la tarjeta sigue mostrando el bloque de color de la categoría.

## Tips de uso

Se cargan en **Panel > Tips de uso**: título, tema, resumen, pasos (uno por línea) y, si querés, producto recomendado, foto y video (archivo propio o link de YouTube). Se guardan junto con el catálogo y entran en el respaldo. La primera vez aparecen los que traía la tienda.

## Estadísticas de visitas

`index.html` incluye el script de Vercel Web Analytics (sin dependencias). Activalo en Vercel > Analytics; mientras no esté activado no hace nada.

## Avisos de pedidos por email

Cada pedido nuevo puede avisarte por email, aunque el panel esté cerrado. Usa [Resend](https://resend.com) (plan gratis) y no agrega dependencias.

1. Creá una cuenta en Resend y generá una API key.
2. En Vercel > Settings > Environment Variables cargá `RESEND_API_KEY` y `ORDER_NOTIFY_EMAIL` (el email donde querés recibir los avisos; con la cuenta gratis debe ser el email con el que te registraste en Resend). Después volvé a desplegar.
3. Hacé un pedido de prueba: el email llega con el detalle y el link al panel.

Sin esas variables no se envía nada. Si el email falla, el pedido igual se guarda y aparece en el panel.

## Retiro y cálculo de envío

En el checkout el cliente puede elegir envío a domicilio o retiro en el local. El envío calcula la distancia por calle con OpenRouteService; el servidor vuelve a calcularla al registrar el pedido. La clave nunca se envía al navegador.

1. Creá una cuenta gratuita en [openrouteservice.org](https://openrouteservice.org/) y generá una API key desde tu perfil.
2. En Vercel > Settings > Environment Variables agregá `ORS_API_KEY` y el origen del local: `SHIPPING_ORIGIN_LAT` + `SHIPPING_ORIGIN_LNG`, o `SHIPPING_ORIGIN_ADDRESS`.
3. Aplicá las variables a Production (y Preview si corresponde) y hacé un redeploy.

No pegues la clave en el repositorio ni uses un nombre `VITE_` para esa variable. Si no está configurada o el servicio no responde, los pedidos siguen funcionando y el envío queda a coordinar.

La tarifa se edita desde **Administración > Configuración** y depende de los kilómetros calculados. Ahí también se define el monto de compra desde el que el envío es gratis (vacío o 0 lo desactiva). Los valores iniciales están en `src/defaults.ts`; no se cobra por debajo de los km configurados y desde ahí se cobra cada kilómetro del total. Se puede cotizar cualquier distancia que OpenRouteService pueda ubicar y para la que encuentre una ruta; el checkout y el servidor calculan el mismo importe.

### WhatsApp y local por provincia
En **Administración > Configuración > Números secundarios y locales por provincia** cada provincia puede tener su WhatsApp, su local o ambos. Si hay al menos una, el cliente elige su provincia en el checkout: el pedido se envía a ese número, y el envío, la hoja de ruta y el retiro usan ese local. Lo que no se cargue usa el WhatsApp y el local principales (`SHIPPING_ORIGIN_*`). La tarifa por kilómetro es la misma para todos los locales.

### Hoja de ruta
Al calcular el envío el cliente ve la hoja de ruta (desde el local hasta su dirección): distancia, tiempo estimado, trazado, pasos y botones "Abrir en Google Maps" e "Imprimir / guardar PDF". El link a la ruta también llega en el mensaje de WhatsApp, en el email y en el panel de admin (pedido → "Ver ruta en Google Maps"). Es la misma consulta que mide la distancia: no usa cuota extra.

### Mapa satelital y ubicación manual
Si el mapa no encuentra la dirección (barrios, manzanas, calles sin cargar), el cliente marca su casa en un mapa satelital y el envío se calcula hasta ese punto; el pedido queda señalado en el panel para que verifiques que coincida con la dirección escrita. Cada pedido con envío tiene **Ver hoja de ruta** en Administración > Pedidos, con mapa, indicaciones, productos y total a cobrar para imprimir. El mapa se puede ver como satélite o como mapa de calles, y ampliar a pantalla completa.

Las direcciones se buscan en dos servicios de HeiGIT con la misma `ORS_API_KEY` (`server/geocode.ts`). Las imágenes satelitales son de Esri World Imagery: revisá sus condiciones de uso comercial.
