# Kimju Hogar · Pruebas automatizadas

[![Pruebas automatizadas](https://github.com/amunozo11/kimju-hogar-pruebas/actions/workflows/tests.yml/badge.svg)](https://github.com/amunozo11/kimju-hogar-pruebas/actions/workflows/tests.yml)

Proyecto final de **Ingeniería de Pruebas Automatizadas** (Universidad Popular del
Cesar): plan, automatización, ejecución y reporte de las pruebas de la tienda
online **Kimju Hogar** (React + Express + MongoDB).

> ⚠️ **Uso educativo. Nunca toca producción.** Todas las suites corren contra un
> backend local con **MongoDB en memoria** y datos ficticios. Correo, WhatsApp,
> Panel de Contabilidad y pasarelas de pago quedan desconectados, y cualquier
> petición HTTP a un host externo se bloquea (`scripts/test-server.js`).

| Suite | Herramienta | Cantidad | Comando |
|---|---|---|---|
| Unitarias + TDD + cobertura | Jest 30 | 42 pruebas · 98,7 % de líneas | `npm run test:unit` |
| API REST | Postman + Newman + htmlextra | 35 requests (192 aserciones) + DDT de 6 filas | `npm run test:api` |
| E2E con POM | Playwright | 16 escenarios × 2 navegadores | `npm run test:e2e` |
| E2E asistidas por IA | Playwright | 3 escenarios | incluidas en `test:e2e` |
| Accesibilidad | @axe-core/playwright | 5 pruebas en 4 páginas | `npm run test:a11y` |
| Rendimiento | Lighthouse | 3 páginas | `npm run lighthouse` |

## ⚡ Instalar y correr todo en otro PC (un solo comando)

**Windows 10/11.** Abre PowerShell y pega:

```powershell
irm https://raw.githubusercontent.com/amunozo11/kimju-hogar-pruebas/main/instalar.ps1 | iex
```

**macOS / Linux:**

```bash
curl -fsSL https://raw.githubusercontent.com/amunozo11/kimju-hogar-pruebas/main/instalar.sh | bash
```

Sin intervención:

1. Instala **Git** y **Node.js LTS** con winget si faltan (en Windows).
2. Clona el repo en el Escritorio, o lo actualiza si ya existe.
3. Instala las dependencias de raíz, backend y frontend **en paralelo**.
4. Descarga Chromium de Playwright y el binario de MongoDB en memoria.
5. Corre **todas** las suites y abre `reports/index.html` con el tablero de resultados.

¿Ya tienes la carpeta (clonada o en ZIP)? Doble clic en **`INSTALAR.cmd`**. Para volver a
correr las pruebas después: doble clic en **`EJECUTAR-PRUEBAS.cmd`**, o:

```bash
npm run test:todo      # todo: unitarias, API, E2E (2 navegadores), IA, axe y Lighthouse  (~3 min)
npm run test:rapido    # sin Lighthouse ni segundo navegador                             (~1,5 min)
```

`test:todo` levanta la API y el frontend **una sola vez** para todas las suites, y
corre las unitarias mientras arrancan los servidores. Opciones del instalador:
`$env:KIMJU_DESTINO` (carpeta) y `$env:KIMJU_MODO = 'rapido' | 'completo' | 'ninguno'`.

Tiempos medidos desde un clon limpio en Windows 10 (4 de diciembre de 2026):
instalación **212 s** (con la caché de npm ya poblada; en un PC nuevo hay que descargar
más, unos 400 MB entre dependencias, Chromium y MongoDB) y pruebas **162 s**, con todas
las etapas en verde.

> Los puntajes de rendimiento de Lighthouse varían de una corrida a otra según la carga
> del equipo, porque el perfil móvil simula una CPU 4 veces más lenta. Para el informe,
> corre `npm run lighthouse` con el equipo libre. Los valores reportados están en
> `reports/lighthouse/resumen.md`.

## Requisitos (instalación manual)

- Node.js 20 o superior y npm
- Git
- Windows, macOS o Linux. En Windows, el segundo navegador local es **Microsoft Edge** (ver `docs/defectos.md`, OBS-01). En CI se usa Firefox.

```bash
git clone https://github.com/amunozo11/kimju-hogar-pruebas.git
cd kimju-hogar-pruebas
npm run setup          # npm ci en raíz, backend y frontend + Chromium de Playwright
```

Suites por separado:

```bash
npm run test:unit      # Jest con cobertura      -> reports/coverage/index.html
npm run test:api       # Newman (CRUD + DDT)     -> reports/newman/*.html
npm run test:e2e       # Playwright + IA         -> reports/playwright/index.html
npm run test:a11y      # axe-core                -> reports/axe/*.json
npm run lighthouse     # Lighthouse              -> reports/lighthouse/*.html, resumen.md
```

No hace falta levantar nada a mano: `test:api` y `lighthouse` arrancan el servidor de
pruebas y lo apagan al terminar, y Playwright lo hace con `webServer`. Para explorar
la app manualmente con los mismos datos: `npm run serve:all` y abrir
<http://127.0.0.1:4173>.

Usuarios de prueba (ficticios, dominio reservado `.test`):

| Rol | Correo | Contraseña por defecto |
|---|---|---|
| Admin | `admin@kimju.test` | `Admin#Prueba2026` (o `TEST_ADMIN_PASSWORD`) |
| Cliente | `cliente@kimju.test` | `Cliente#Prueba2026` (o `TEST_USER_PASSWORD`) |

## Estructura

```
backend/                  API Express (copia de Kimju-Hogar/backend-kimju-hogar@8a4d1bc)
  tests/unit/             Pruebas unitarias Jest (stock.test.js = TDD)
frontend/                 React + Vite (copia de Kimju-Hogar/frontend-kimju-hogar@c3ad15a)
postman/                  Colecciones v2.1, environment y data/login-ddt.csv
e2e/
  pages/                  Page Objects (9)
  fixtures/test.js        Inyección de page objects con test.extend
  setup/auth.setup.js     Reinicio de la base + storageState de cliente y admin
  tests/                  autenticacion, catalogo, carrito (3 flujos críticos)
  ia/                     Pruebas asistidas por IA (versión final revisada)
  a11y/                   axe-core
scripts/                  servidor de pruebas, semilla, build, Lighthouse, Newman, generador Postman
docs/                     plan de pruebas, defectos, IA (prompts, generado, revisión), informe
reports/                  reportes generados (cobertura, newman, playwright, axe, lighthouse, tdd, consola)
.github/workflows/        pipeline de GitHub Actions
```

## Ciclo TDD (Entregable 2)

```
6390406 test: disponibilidad de stock por talla/color antes de crear la orden (red)
340d170 feat: calcula el stock disponible por talla/color y los faltantes de una orden (green)
2841357 refactor: orderController delega la verificacion de stock en utils/stock
```

Salida de cada fase: `reports/tdd/01-red.txt`, `02-green.txt` y `03-refactor.txt`.

## data-testid agregados a la aplicación

| Atributo | Componente |
|---|---|
| `product-card` | `components/ui/ProductCard.jsx` |
| `cart-button`, `cart-count`, `user-menu`, `search-suggestions` | `components/layout/Navbar.jsx` |
| `cart-item`, `cart-item-quantity`, `cart-subtotal` | `components/layout/CartDrawer.jsx` |
| `product-price`, `product-old-price`, `product-stock`, `product-quantity` | `pages/ProductDetail.jsx` |
| `checkout-summary` | `pages/Checkout.jsx` |

También se asociaron `<label>` a sus campos (login y modal de producto), y se agregaron
`role="dialog"`, `role="alert"` y `aria-label` en botones que solo tienen ícono.

## Integración continua

`.github/workflows/tests.yml` se dispara en cada push y pull request a `main`. Las
etapas van en cadena y, si una falla, las siguientes no se ejecutan:

1. Unitarias con cobertura → 2. API con Newman → 3. E2E Chromium + Firefox + IA + axe → 4. Lighthouse

Cada etapa publica sus reportes como artefactos. Las credenciales de prueba se leen de
**Secrets** (`TEST_JWT_SECRET`, `TEST_ADMIN_PASSWORD`, `TEST_USER_PASSWORD`). Son
opcionales: sin ellos se usan los valores de prueba por defecto.

## Documentación

- [Plan de pruebas y matriz de casos](docs/plan-de-pruebas.md)
- [Registro de defectos](docs/defectos.md)
- [Pruebas asistidas por IA: prompts](docs/ia/prompts.md) · [revisión crítica](docs/ia/revision-critica.md)
- [Informe final](docs/informe-final.md)
