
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
- Los pedidos guardados incluyen datos de clientes (nombre y dirección). Mantené el Blob en modo **privado**.

## Fotos de productos

Cada producto tiene un campo opcional **Foto** (Panel > Productos). Dos formas de usarlo:

1. Subí la imagen a `public/productos/` (por ejemplo `limpiavidrios.jpg`) y escribí `/productos/limpiavidrios.jpg`.
2. Pegá un link `https://…` a una imagen.

Recomendado: imagen cuadrada, fondo claro y menos de 300 KB. Sin foto, la tarjeta sigue mostrando el bloque de color de la categoría.

## Estadísticas de visitas

`index.html` incluye el script de Vercel Web Analytics (sin dependencias). Activalo en Vercel > Analytics; mientras no esté activado no hace nada.
