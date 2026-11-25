# Plan de pruebas — Kimju Hogar

## 1. Descripción del sistema

**Kimju Hogar** es la tienda online de artículos de hogar y decoración de Kimju
(Valledupar). Los clientes navegan el catálogo, filtran, buscan, agregan al
carrito, se registran o inician sesión (también con Google) y pagan con Wompi,
Addi o Sistecrédito. Un administrador gestiona productos, categorías, usuarios y
órdenes desde un panel. Cada venta pagada se reporta al Panel de Contabilidad.

| Capa | Tecnología |
|---|---|
| Frontend | React 18 + Vite 5 + Tailwind CSS 3, React Router 6, Axios, Framer Motion |
| Backend | Node.js + Express 5 (API REST), JWT (`x-auth-token`), bcryptjs, Nodemailer |
| Base de datos | MongoDB (Mongoose 9), compartida con Kimju Calzado y el Panel |
| Integraciones | Wompi, Addi, Sistecrédito, Google OAuth, Panel de Contabilidad, WhatsApp, Gmail |

```
Navegador ──HTTP──> Frontend (Vite/React) ──REST /api──> Backend (Express)
                                                         ├── MongoDB
                                                         └── Servicios externos (pagos, panel, correo, WhatsApp)
```

### Alcance

| Dentro del alcance | Fuera del alcance (y por qué) |
|---|---|
| Autenticación (registro, login, control de acceso por rol) | Login con Google (requiere cuenta real y consentimiento OAuth) |
| Catálogo: listado, filtros, búsqueda, detalle | Pasarelas Wompi, Addi y Sistecrédito (cobros reales; solo se valida la orden previa al pago) |
| Carrito y paso al checkout | Correo, WhatsApp y Panel de Contabilidad (se neutralizan en el entorno de pruebas) |
| Órdenes: creación, validación de stock, pago manual, estados | Carga masiva por CSV, subida de imágenes |
| Administración de productos y categorías | Recuperación de contraseña por correo |
| Accesibilidad y rendimiento de páginas clave | |

## 2. Roles de calidad

El equipo del proyecto se organiza con estos roles. Una misma persona puede tener más de uno.

| Rol | Responsabilidad | Etapas del ciclo de vida |
|---|---|---|
| Analista de pruebas | Identifica riesgos, diseña la matriz de casos y la trazabilidad a requisitos | Requisitos, diseño |
| Automatizador | Implementa las suites unitarias, de API y E2E, los page objects y los datos semilla | Construcción |
| Revisor (QA lead) | Revisa los PR de pruebas: AAA, locators, aserciones web-first, sin esperas fijas | Construcción, integración |
| Responsable de CI | Mantiene el pipeline, los secrets y la publicación de reportes | Integración, despliegue |
| Desarrollador | Corrige defectos y escribe la prueba unitaria que los reproduce (TDD) | Construcción, mantenimiento |

## 3. Estrategia

### Niveles y tipos de prueba

| Nivel | Herramienta | Qué valida | Tipos |
|---|---|---|---|
| Unitaria | Jest 30 (+ mocks, cobertura) | Reglas de negocio aisladas: pagos, stock, fulfillment, sincronización con el Panel, middlewares de acceso | Funcional, negativa, regresión |
| Integración (API) | Postman + Newman + htmlextra | Contrato y comportamiento de la API REST real sobre una base en memoria | Funcional, negativa, contrato (JSON Schema), DDT, rendimiento |
| Sistema (E2E) | Playwright (JS) con POM | Flujos de usuario completos en el navegador (Chromium + Edge local, Chromium + Firefox en CI) | Funcional, negativa, humo, DDT |
| Aceptación / no funcional | axe-core, Lighthouse | Accesibilidad WCAG 2.1 AA y rendimiento percibido | Accesibilidad, rendimiento |

### Pirámide del proyecto (cantidades reales)

```
              /\        E2E: 16 escenarios x 2 navegadores + 3 asistidos por IA
             /  \       Accesibilidad: 5 pruebas axe (4 páginas)
            /----\
           /      \     API: 35 requests (192 aserciones) + DDT 6 iteraciones (30 aserciones)
          /--------\
         /          \   Unitarias: 42 pruebas en 5 suites (6 módulos)
        /____________\
```

### Riesgos priorizados

| Riesgo | Impacto | Prob. | Mitigación (casos) |
|---|---|---|---|
| Un usuario sin permisos modifica el catálogo o ve órdenes ajenas | Alto | Media | CP-06, CP-23, CP-24, CP-26 |
| Se vende más de lo que hay en stock | Alto | Media | CP-21, CP-27, unitarias de `utils/stock` (TDD) |
| El total cobrado no coincide con el calculado | Alto | Baja | CP-20, unitarias de `applySurcharge` |
| La venta no llega a contabilidad o llega con el medio de pago equivocado | Alto | Media | Unitarias de `panelSync` y `orderFulfillment` |
| La API responde 5xx ante entradas inválidas | Medio | Alta | Carpeta "05 Negativos" con el test global "[Robustez]" |
| El cliente no encuentra productos | Medio | Media | CP-09, CP-10, IA-02 |
| Barreras de accesibilidad | Medio | Alta | A11Y-01..05 |

### Criterios de rendimiento (umbrales)

- API: **< 500 ms** en consultas (GET) y **< 1000 ms** en escrituras. Se verifica en
  **todos** los requests con un test a nivel de colección (`pm.response.responseTime`).
- Lighthouse (perfil móvil): puntaje de rendimiento **≥ 70** en inicio, tienda y login.
  Se reportan LCP, CLS y TBT.
- Accesibilidad: **0** violaciones `critical`/`serious` de axe. Puntaje Lighthouse de accesibilidad ≥ 90.

## 4. Entornos y datos de prueba

| Elemento | Cómo funciona |
|---|---|
| API de pruebas | `npm run server:test` levanta el backend **real** (`backend/index.js`) contra **MongoDB en memoria** (`mongodb-memory-server`, puerto 27018) |
| Aislamiento de producción | Variables del Panel, correo, WhatsApp, Wompi, Addi, Sistecrédito y Google se fuerzan **vacías**. Nodemailer se reemplaza por un transporte falso y axios **bloquea** cualquier host que no sea `127.0.0.1`/`localhost`. Si `MONGO_URI` no es local, el proceso se detiene |
| Frontend de pruebas | `scripts/build-frontend.js` compila con `VITE_API_URL=http://127.0.0.1:5000/api` (aborta si no es local) y `vite preview` lo sirve en `:4173` |
| Datos semilla | `scripts/seed/seed.js`: admin y cliente `@kimju.test`, 4 categorías, 7 productos visibles y 3 que **no** deben verse (agotado, inactivo, de la otra tienda) |
| Limpieza | `POST /__test__/reset` (solo existe en el servidor de pruebas) borra y vuelve a sembrar. Lo llama el proyecto `setup` de Playwright. Las pruebas que crean datos los borran en `afterEach` |
| Credenciales | Valores de prueba por defecto, sobrescribibles con `TEST_ADMIN_PASSWORD`, `TEST_USER_PASSWORD` y `TEST_JWT_SECRET` (GitHub Secrets en CI) |

## 5. Matriz de casos de prueba

| ID | Descripción | Precondiciones | Pasos y datos | Resultado esperado | Nivel | Prior. | Automatizado en |
|---|---|---|---|---|---|---|---|
| CP-01 | Inicio de sesión con credenciales válidas | Cliente sembrado | 1. Abrir /login 2. `cliente@kimju.test` + clave 3. Clic en Iniciar Sesión | Redirige a `/` y la barra muestra la inicial "C" con nombre accesible "Mi cuenta (Cliente Prueba)" | E2E | Alta | `autenticacion.spec.js` |
| CP-02 | Login rechazado (DDT: clave incorrecta, correo no registrado, correo en mayúsculas) | — | Login con cada fila de `LOGINS_INVALIDOS` | Alerta "Invalid Credentials", sigue en /login, sin sesión | E2E | Alta | `autenticacion.spec.js` |
| CP-03 | Registro de cliente nuevo | — | /register con correo único | Queda autenticado y vuelve al inicio | E2E | Alta | `autenticacion.spec.js` |
| CP-04 | Registro con contraseñas distintas | — | Confirmación distinta | Alerta "Las contraseñas no coinciden" | E2E | Media | `autenticacion.spec.js` |
| CP-05 | Checkout sin sesión | Visitante | Abrir /checkout | Redirige a /login | E2E | Alta | `autenticacion.spec.js` |
| CP-06 | Cliente intenta entrar a /admin | Sesión de cliente | Abrir /admin | Página 404, no se ve el panel | E2E | Alta | `autenticacion.spec.js` |
| CP-07 | Cerrar sesión | Sesión de cliente | Clic en "Cerrar Sesión" | Vuelve "Ingresar" y desaparece el menú de usuario | E2E | Media | `autenticacion.spec.js` |
| CP-08 | Catálogo muestra solo productos vendibles | Semilla | Abrir /shop | 7 tarjetas; sin el agotado, el inactivo ni el de Kimju Calzado | E2E | Alta | `catalogo.spec.js` |
| CP-09 | Filtro por categoría | — | Clic en "Cocina" | Solo 2 productos de cocina | E2E | Media | `catalogo.spec.js` |
| CP-10 | Búsqueda sin resultados | — | Buscar "unicornio volador", luego "Ver todos" | Estado vacío y luego las 7 tarjetas con el buscador limpio | E2E | Media | `catalogo.spec.js` |
| CP-11 | Detalle con descuento | — | Abrir "Set de Frascos Herméticos" | Antes $48.000, ahora $43.200, "8 unidades en stock" | E2E | Media | `catalogo.spec.js` |
| CP-12 | Agregar con variación y cantidad | — | Lámpara, color Rosa, cantidad 2 | Carrito con "Rosa", cantidad 2, subtotal $130.000, contador 2 | E2E | Alta | `carrito.spec.js` |
| CP-13 | Cambiar cantidad y eliminar | — | Cojín + Taza, +1 a la taza, eliminar el cojín | Subtotal $89.000 → $50.000; 1 ítem | E2E | Alta | `carrito.spec.js` |
| CP-14 | Llegar al checkout autenticado | Sesión de cliente, carrito remoto vacío | Agregar la cesta → Checkout | Resumen con la cesta, Qty 1, nombre precargado, botón de pago habilitado | E2E | Alta | `carrito.spec.js` |
| CP-15 | Login de admin entrega JWT con rol admin | Admin sembrado | `POST /auth/login` | 200, contrato `{token}`, payload con `role: admin` | API | Alta | Postman 01 |
| CP-16 | El perfil no expone la contraseña | Token de cliente | `GET /users/profile` | 200, JSON Schema con `not required password` | API | Alta | Postman 01 |
| CP-17 | CRUD de productos encadenado | Token de admin | POST → GET → PUT → similares → DELETE → GET | 201/200/200/200/200/404; el `productoId` del POST se reutiliza | API | Alta | Postman 02 |
| CP-18 | Catálogo público oculta productos no vendibles y no se cachea | — | `GET /products` | Solo `type: hogar` con `stock > 0`; `Cache-Control: no-store` | API | Alta | Postman 02 |
| CP-19 | CRUD de categorías encadenado y slug | Token de admin | POST → GET → PUT → DELETE | Slug generado, la categoría vacía no se lista, eliminación mueve productos a General | API | Media | Postman 03 |
| CP-20 | Crear orden calcula el total en el servidor | Token de cliente | 2 tazas + envío 6.000, `paymentMethod: "wompi"` | 201, `WOMPI`, total 56.000, `isPaid: false` | API | Alta | Postman 04 |
| CP-21 | El pago manual descuenta stock | Orden creada | `PUT /orders/:id/pay` y luego `GET` del producto | Orden pagada (`MANUAL`) y stock −2 | API | Alta | Postman 04 |
| CP-22 | Validaciones 400 | — | Orden vacía, medio de pago inexistente, registro y login sin contraseña, categoría duplicada | 400 con mensaje claro; **nunca 5xx** | API | Alta | Postman 05 |
| CP-23 | 401 sin token o con token alterado | — | `GET /users/profile` sin token; token con un carácter extra | 401 con el mensaje correspondiente | API | Alta | Postman 05 |
| CP-24 | 403 cliente en rutas de administración | Token de cliente | Listar todas las órdenes, crear producto, borrar categoría | 403 | API | Alta | Postman 05 |
| CP-25 | 404 recursos inexistentes | — | Producto y orden con id `000…0` | 404 | API | Media | Postman 05 |
| CP-26 | 409 cantidad mayor al stock | — | 999 tazas | 409, mensaje "quedan N" y detalle `unavailable` | API | Alta | Postman 05 |
| CP-27 | Login DDT (6 filas) | — | `postman/data/login-ddt.csv` | Código, rol y mensaje esperados por fila (`pm.iterationData.get`) | API | Alta | Postman DDT |
| CP-28 | Stock disponible por talla o color | — | `utils/stock` | Usa la variante elegida; 0 si inactivo o inexistente | Unitaria | Alta | `stock.test.js` (TDD) |
| CP-29 | Confirmar pago es idempotente y robusto | Mocks | `markOrderAsPaid` | Una sola vez; confirma aunque falle el correo | Unitaria | Alta | `orderFulfillment.test.js` |
| CP-30 | Venta al Panel con etiqueta correcta | Mock de axios | `syncSaleToPanel` | "Sistecrédito", talla/color correctos; nunca reenvía ni envía simuladas | Unitaria | Alta | `panelSync.test.js` |
| IA-01 | Admin crea producto desde el panel | Sesión de admin | Modal "Nuevo Producto" | Fila en el panel y tarjeta en la tienda con $18.000 | E2E (IA) | Media | `e2e/ia/` |
| IA-02 | Autocompletado del buscador | — | "taz" → sugerencia; "lampara" sin tilde | Detalle de la taza; la lámpara sin tilde falla (DEF-05) | E2E (IA) | Media | `e2e/ia/` |
| A11Y-01..05 | Accesibilidad de inicio, tienda, login y detalle | — | axe WCAG 2.1 A/AA | 0 violaciones critical/serious; contraste en A11Y-05 (DEF-04) | Aceptación | Media | `e2e/a11y/` |

### Trazabilidad a requisitos

| Requisito | Casos |
|---|---|
| RF-01 Autenticación y sesión | CP-01..CP-07, CP-15, CP-16, CP-23, CP-27 |
| RF-02 Control de acceso por rol | CP-06, CP-24, unitarias de middlewares |
| RF-03 Catálogo y búsqueda | CP-08..CP-11, CP-18, IA-02 |
| RF-04 Carrito y checkout | CP-12..CP-14 |
| RF-05 Órdenes, stock y pagos | CP-20, CP-21, CP-22, CP-26, CP-28, CP-29 |
| RF-06 Administración del catálogo | CP-17, CP-19, IA-01 |
| RF-07 Integración contable | CP-30 |
| RNF-01 Rendimiento | Test global de Newman, Lighthouse |
| RNF-02 Accesibilidad | A11Y-01..05, Lighthouse |
