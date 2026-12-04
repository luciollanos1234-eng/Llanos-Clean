
# Llanos Clean

## Deploy en Vercel

La tienda estática se genera en `dist` y todas las rutas `/api/*` las atiende `api/[...path].ts`.
Para que catálogo, panel, pedidos y movimientos funcionen en producción:

1. Conectá al proyecto de Vercel un almacén **privado** de Vercel Blob. Las funciones leen y escriben ahí usando las credenciales que Vercel asigna al proyecto.
2. En las variables de entorno de Vercel configurá `ADMIN_USER`, `ADMIN_PASSWORD_HASH` y `SESSION_SECRET`. El hash se genera localmente con `pnpm run hash:admin-password`; `SESSION_SECRET` debe ser aleatoria y tener al menos 32 caracteres. Configurá también `TRUST_PROXY=true` para que el servidor reconozca correctamente las solicitudes que pasan por Vercel.
3. Volvé a desplegar el proyecto.

Al iniciar el Blob por primera vez, el catálogo se crea a partir de `server/data/products.json`. Los pedidos, ajustes y movimientos comienzan vacíos. El archivo local `server/data/db.json` no se sube ni se migra automáticamente porque puede contener datos personales de clientes. El desarrollo local continúa usando los archivos JSON locales.
