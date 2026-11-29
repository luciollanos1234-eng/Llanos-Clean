# Catálogo de Limpieza

Tienda de artículos de limpieza con catálogo, carrito, pedidos por WhatsApp y un panel de administración con
stock, ganancias y pérdidas.

- **Tienda (frontend):** React 18 + TypeScript + Vite + Tailwind CSS 3.
- **API (backend):** Node + Express + TypeScript. Guarda pedidos, stock y movimientos en un archivo JSON.

## Puesta en marcha

```bash
npm install
cp .env.example .env     # en Windows: copy .env.example .env
```

Completá en `.env` como mínimo `ADMIN_PASSWORD` y `SESSION_SECRET` (el servidor no arranca sin ellos):

```bash
node -p "require('crypto').randomBytes(32).toString('hex')"   # para generar SESSION_SECRET
```

Después:

```bash
npm run dev
```

- Tienda: http://localhost:5173
- Panel de administración: http://localhost:5173/admin (también disponible en http://localhost:5173/panel)
- API: http://localhost:3001 (Vite le reenvía `/api`)

### Producción

```bash
npm run build     # chequea tipos y compila la tienda a dist/
npm start         # el mismo servidor entrega la tienda y la API
```

Poné el sitio detrás de HTTPS (y `TRUST_PROXY=true` si usás un proxy o un hosting con proxy).

## Variables de entorno (`.env`)

| Variable | Para qué sirve |
| --- | --- |
| `VITE_WHATSAPP_NUMBER` | Número de WhatsApp de la tienda (código de país + número, solo dígitos). Llega al navegador. |
| `PORT` | Puerto de la API (3001 por defecto). |
| `ADMIN_USER` / `ADMIN_PASSWORD` | Credenciales del panel. **Solo las lee el servidor.** |
| `SESSION_SECRET` | Clave (mín. 32 caracteres) con la que se firman las sesiones. |
| `SESSION_HOURS` | Duración de la sesión de administrador (8 por defecto). |
| `DATA_FILE` | Archivo donde se guardan los datos (`server/data/db.json`). Hacele copias de seguridad. |
| `TRUST_PROXY` | `true` si está detrás de un proxy con HTTPS. |

> Solo las variables que empiezan con `VITE_` se publican en el navegador. `ADMIN_PASSWORD` y
> `SESSION_SECRET` nunca salen del servidor.

## Cómo se actualiza todo al concretar una venta

1. El cliente arma el carrito y toca **Finalizar pedido por WhatsApp**. El servidor registra el pedido como
   **pendiente** (con los precios del servidor, no los del navegador) y se abre WhatsApp con el mensaje y el N° de pedido.
2. El pedido aparece en **Panel → Pedidos** (el panel se refresca solo cada 15 s y al volver a la pestaña).
3. Cuando cobrás y entregás, tocás **Concretar venta**. En ese momento:
   - se descuenta el stock,
   - se suman las ventas y el costo de lo vendido,
   - se recalculan ganancia bruta, resultado neto, ROI y el resultado por mes.
4. Si hay que deshacerlo, **Anular venta** devuelve el stock y los resultados. Si falta stock para concretar,
   el servidor lo impide y avisa qué producto falta (cargá antes la compra en Movimientos).

Los pedidos pendientes **no** mueven stock ni ganancias.

## Panel de administración (`/admin`)

Ruta oculta (no hay ningún link desde la tienda). Pide el usuario y la contraseña del `.env`.

- **Resumen:** inversión vs. patrimonio, ganancias vs. pérdidas, resultado neto, ROI, ventas, costo de lo vendido,
  mermas, gastos, efectivo, stock valuado, recupero de la inversión y resultado por mes.
- **Pedidos:** pendientes, concretados y cancelados, con el detalle del cliente y los productos.
- **Stock:** stock por producto, mínimos con alertas, costo promedio, margen y valor en stock.
- **Movimientos:** compras de stock, ventas de mostrador, mermas, gastos y aportes de capital.
- **Configuración:** inversión inicial, respaldo JSON y exportación CSV.

Cómo se calcula (costo promedio ponderado):

```
Ganancia bruta = Ventas − Costo de lo vendido
Resultado neto = Ganancia bruta − Mermas (al costo) − Gastos
Efectivo       = Inversión + Ventas − Compras − Gastos
Patrimonio     = Efectivo + Stock valuado a costo
ROI            = Resultado neto / Inversión
```

### Seguridad: qué está resuelto y qué no

Resuelto: la contraseña vive en el servidor; la sesión es una cookie firmada `HttpOnly` + `SameSite=Strict`
(`Secure` con HTTPS); todas las rutas `/api/admin/*` exigen sesión; comparación de credenciales en tiempo
constante; 5 intentos fallidos bloquean 1 minuto; los pedidos se validan y se re-calculan con los precios del servidor;
los cambios solo se aceptan del mismo origen.

A tener en cuenta:

- Es un solo administrador (un usuario y contraseña en `.env`). Para cambiarlos, editá `.env` y reiniciá.
- La base es un archivo JSON: sirve para un comercio chico con un solo servidor. Si crecés, migrá a una base real.
- Los precios y productos viven en `src/data/products.ts` (el servidor usa ese mismo archivo). Si cambiás un precio,
  reiniciá la API.
- No hay recuperación de contraseña ni auditoría de cambios.

## Estructura

```
catalogo-limpieza/
├── index.html  package.json  vite.config.ts  tailwind.config.ts  postcss.config.js
├── tsconfig.json  tsconfig.server.json  .env.example
├── server/                    # API Express
│   ├── index.ts               # arranque
│   ├── app.ts                 # middlewares, CSRF por origen, archivos estáticos
│   ├── config.ts              # lee y valida .env
│   ├── auth.ts                # sesión firmada, login, límites de intentos
│   ├── routes.ts              # /api/orders, /api/auth/*, /api/admin/*
│   ├── orders.ts              # validar pedido, crear, concretar/anular
│   ├── db.ts                  # archivo JSON con escrituras atómicas
│   ├── catalog.ts  errors.ts
│   └── data/                  # db.json (se crea solo; no se sube a git)
└── src/
    ├── main.tsx  App.tsx  index.css  config.ts
    ├── pages/                 # StorePage, AdminPage
    ├── components/            # tienda: Header, Hero, ProductCard, CartSection, CheckoutForm…
    ├── hooks/                 # useCatalog, useCart
    ├── lib/                   # format, pricing, catalog, whatsapp, ordersApi
    ├── data/                  # categories.ts, products.ts (precios y modelos de ejemplo)
    ├── types/
    └── features/admin/        # panel
        ├── auth/              # AuthProvider, LoginScreen
        ├── components/        # Resumen, Pedidos, Stock, Movimientos, Configuración
        ├── hooks/             # useAdminData (consulta y acciones contra la API)
        └── lib/               # accounting (cálculos), api, validation, export
```

`src/features/admin/lib/accounting.ts` y `validation.ts` se comparten entre el panel y el servidor, así los cálculos
son idénticos en ambos lados.

## Scripts

`npm run dev` · `npm run build` · `npm start` · `npm run typecheck`
