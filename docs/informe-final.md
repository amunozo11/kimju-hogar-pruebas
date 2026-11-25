# Informe final — Automatización de pruebas de Kimju Hogar

## 1. Portada

| | |
|---|---|
| **Universidad** | Universidad Popular del Cesar |
| **Curso** | Ingeniería de Pruebas Automatizadas · Proyecto final (electiva) |
| **Docente** | Ing. Esp. Amilkar Hernández |
| **Proyecto** | Kimju Hogar, tienda online de hogar y decoración |
| **Stack** | Frontend: React 18 + Vite · Backend: Node.js + Express 5 · Base de datos: MongoDB |
| **Integrantes** | 1. _(completar)_  2. _(completar)_  3. _(completar)_  4. _(completar)_ |
| **Repositorio** | _(completar con la URL del repo donde se suba este proyecto)_ |
| **Fecha** | 25 de noviembre de 2026 |

## 2. Resumen ejecutivo

Se diseñaron, automatizaron y ejecutaron las pruebas de Kimju Hogar en los cuatro
niveles de la pirámide, siempre contra un **entorno local aislado**: el backend real
sobre MongoDB en memoria, con datos ficticios y todas las integraciones externas
desconectadas. Producción no se tocó en ningún momento.

| Nivel | Pruebas | Resultado |
|---|---|---|
| Unitarias (Jest) | 42 en 5 suites, 6 módulos | 42/42 ✔ · cobertura **98,7 %** de líneas |
| API (Newman) | 35 requests · 192 aserciones + DDT 6 iteraciones · 30 aserciones | 222/222 ✔ |
| E2E (Playwright) | 16 escenarios × 2 navegadores + 3 asistidos por IA | 35/35 ✔ en Chromium + Edge (incluye 1 fallo esperado, DEF-05) |
| Accesibilidad (axe) | 5 pruebas sobre 4 páginas | 4 ✔ + 1 fallo esperado (DEF-04) |
| Rendimiento (Lighthouse) | 3 páginas | inicio 72 · tienda **67** · login 77 |

**Hallazgos principales.** Las pruebas encontraron **8 defectos reales**. El más grave
(**DEF-01, crítico**): *cualquier cliente registrado podía crear, editar y borrar
productos y categorías*, porque las rutas no verificaban el rol de administrador.
También encontraron dos respuestas 500 ante entradas inválidas (DEF-02/03), barreras
de accesibilidad (DEF-08), una búsqueda que no tolera la falta de tildes (DEF-05) y
problemas de rendimiento en el inicio y la tienda (DEF-06/07). Se corrigieron y
verificaron con la misma prueba **DEF-01, 02, 03 y 08**. Los demás quedaron
documentados con pruebas marcadas `test.fail()`.

## 3. Descripción del sistema

Ver [plan de pruebas §1](plan-de-pruebas.md#1-descripción-del-sistema): propósito,
arquitectura (React/Vite → API Express → MongoDB y servicios externos), stack, y
módulos dentro y fuera del alcance. Fuera del alcance quedaron las pasarelas de pago
reales, Google OAuth, el correo y WhatsApp, porque implican cobros, cuentas o envíos
reales.

## 4. Estrategia y plan de pruebas

Ver [plan de pruebas](plan-de-pruebas.md) §2–§4: roles de calidad por etapa, niveles
y tipos, pirámide con cantidades reales, riesgos priorizados, umbrales de
rendimiento y accesibilidad, y entornos y datos.

Decisión clave: el servidor de pruebas (`scripts/test-server.js`) **ejecuta el
backend real**, no un mock. Solo reemplaza la base de datos (en memoria) y blinda las
salidas a terceros. Así las pruebas de API y E2E validan el código de producción sin
poner en riesgo datos ni cuentas reales.

## 5. Diseño de casos de prueba

30 casos (CP-01…CP-30) más IA-01/02 y A11Y-01..05, todos trazados a 7 requisitos
funcionales y 2 no funcionales. Resumen por nivel: 14 E2E, 13 de API y 3 unitarios
de alto nivel (además de las 42 pruebas unitarias individuales). La matriz completa
y la trazabilidad están en el [anexo A](plan-de-pruebas.md#5-matriz-de-casos-de-prueba).

## 6. Pruebas unitarias

- **Framework:** Jest 30, con `jest.mock`, `jest.spyOn`, `jest.useFakeTimers` y cobertura de V8.
- **Módulos probados (6):** `config/payments` (catálogo de medios de pago y
  recargos), `utils/orderFulfillment` (confirmación de pago), `services/panelSync`
  (reporte contable), `middleware/authMiddleware` y `adminMiddleware`, y `utils/stock` (TDD).
- **Cada módulo** tiene camino feliz, caso límite y caso negativo, con AAA marcado y
  hooks `beforeEach`/`afterEach`.
- **Dobles de prueba:** modelos de Mongoose (repositorio), axios hacia el Panel
  (servicio externo), correo, WhatsApp y el **reloj** (para el JWT expirado).

```js
it('rechaza un token un segundo despues de expirar (caso limite con reloj simulado)', () => {
    // Arrange
    jest.useFakeTimers({ now: new Date('2026-01-01T00:00:00Z') });
    const token = jwt.sign({ user: { id: 'u1' } }, SECRETO, { expiresIn: 60 });
    jest.setSystemTime(new Date('2026-01-01T00:01:01Z'));

    // Act
    auth(crearReq(token), res, next);

    // Assert
    expect(res.status).toHaveBeenCalledWith(401);
});
```

- **TDD:** la verificación de stock por talla o color se extrajo de `orderController`
  con el ciclo **Red → Green → Refactor**. Commits `6390406` (test, 9/9 en rojo),
  `340d170` (feat, 9/9 en verde) y `2841357` (refactor, 42/42 en verde). Evidencia
  en `reports/tdd/`.
- **Cobertura:** 98,2 % de sentencias, 85,6 % de ramas, 100 % de funciones y
  **98,7 % de líneas** (mínimo exigido: 75 %, con umbral configurado en Jest).
  Reporte HTML en `reports/coverage/index.html`.

## 7. Pruebas de API

- **Colección v2.1** con 5 carpetas: Autenticación, Productos (CRUD), Categorías (CRUD), Órdenes y **Negativos**. Más una colección DDT.
- **Autenticación automatizada:** los requests de login guardan `adminToken` y
  `userToken` en el environment. Un **pre-request a nivel de colección** lee el
  encabezado `X-Auth-As` de cada request (`admin`, `user` o `none`) y envía el
  `x-auth-token` que corresponde.
- **CRUD encadenado** de productos y categorías: el id del POST se reutiliza en el GET, el PUT y el DELETE, y se confirma con un 404 final.
- **JSON Schema** en 6 respuestas: token, perfil (sin contraseña), producto, categoría y orden.
- **Negativos (14):** 400 ×5, 401 ×2, 403 ×3, 404 ×2, 409 y 410.
- **Robustez y rendimiento** en *todos* los requests (test a nivel de colección):
  nunca 5xx, GET < 500 ms y escrituras < 1000 ms. Tiempo promedio: 10 ms.
- **DDT:** `postman/data/login-ddt.csv` (6 filas), leído con `pm.iterationData.get()`.
- **Newman** (`npm run test:api`) genera los reportes htmlextra en `reports/newman/`.
  La primera ejecución (`reports/newman/antes-de-correcciones/`) falló en **11
  aserciones** por DEF-01/02/03. Tras las correcciones, 222/222 pasan.

## 8. Pruebas E2E

- **Tres flujos críticos:** Autenticación y control de acceso (7 escenarios),
  Catálogo (4) y Carrito → Checkout (3). En total, **16 escenarios** en 3 archivos
  `.spec`, con 6 negativos y 1 DDT de 3 casos.
- **POM:** 9 page objects en `e2e/pages/` (NavBar, LoginPage, RegisterPage,
  ShopPage, ProductPage, CartDrawer, CheckoutPage, NotFoundPage y
  AdminDashboardPage). Los locators se declaran en el constructor, los métodos son
  acciones de negocio sin aserciones, y se inyectan con `test.extend` en
  `e2e/fixtures/test.js`.
- **Locators:** `getByRole` y `getByLabel` en primer lugar; `getByTestId` para
  precio, stock y carrito; `filter({ hasText })` para listas. Sin XPath, sin CSS,
  sin `nth()` y sin `waitForTimeout`.
- **Login reutilizable:** un proyecto `setup` reinicia la base y guarda el
  `storageState` de cliente y admin.
- **Configuración:** `baseURL`, reporter `html` + `junit`, `screenshot: 'only-on-failure'`,
  `trace: 'on-first-retry'`, `video: 'retain-on-failure'`, `testIdAttribute`,
  `locale: 'es-CO'`, y `webServer`, que levanta la API y el frontend.
- **Navegadores:** Chromium + Microsoft Edge en local, Chromium + Firefox en CI (ver OBS-01).
- **Resultado:** en la corrida final, **43/43 pruebas de Playwright en verde** en 2,1 min (3 de setup, 16 en Chromium, 16 en Edge, 3 de IA y 5 de accesibilidad), incluidos 2 fallos esperados marcados con `test.fail()` (DEF-04 y DEF-05) y sin pruebas inestables. En una corrida anterior IA-01 fue *flaky* una vez por un timeout al crear el contexto del navegador (OBS-02). Reporte HTML con capturas y traces en `reports/playwright/index.html`.

## 9. Pruebas asistidas por IA

Detalle completo en [docs/ia/prompts.md](ia/prompts.md) y
[docs/ia/revision-critica.md](ia/revision-critica.md).

- Se generaron 2 pruebas que no estaban cubiertas: **IA-01** (el admin crea un
  producto desde el panel) e **IA-02** (autocompletado del buscador, con y sin tilde).
- Los prompts incluyen rol, contexto, tarea, restricciones y formato de salida. Como
  contexto se usaron snapshots ARIA de la app, la misma representación que usa
  Playwright MCP. *Declaración:* en la sesión de generación el servidor MCP no estaba
  disponible como herramienta. El repo trae `.mcp.json` para repetir el proceso con MCP.
- **El código generado, ejecutado sin editar, dio 2 fallos y 1 falso positivo.**
  Formato de moneda tomado de un snapshot en inglés, una prueba que no ejercitaba el
  autocompletado (hacía clic en una tarjeta del inicio) y otra que "pasaba" con un
  defecto real presente. Ese falso positivo destapó **DEF-05**.
- Las versiones finales (`e2e/ia/`) usan el POM, datos únicos con limpieza y
  aserciones acotadas.
- **Reflexión:** la IA acelera el primer borrador y propone escenarios valiosos, pero
  una prueba verde no es una prueba correcta. Hay que verla fallar y verificar el
  comportamiento por otra vía.

## 10. Resultados y métricas

| Nivel | Total | Aprobadas | Fallidas | Omitidas | Fallos esperados (`test.fail`) | Tiempo |
|---|---|---|---|---|---|---|
| Unitarias | 42 | 42 | 0 | 0 | 0 | ~2 s |
| API (CRUD + negativos) | 192 aserciones / 35 requests | 192 | 0 | 0 | 0 | ~14 s (con arranque) |
| API (DDT) | 30 aserciones / 6 iteraciones | 30 | 0 | 0 | 0 | incluido |
| E2E + IA + a11y (Playwright) | 43 | 41 | 0 | 0 | 2 (DEF-04, DEF-05) | 2,1 min |

| Métrica | Valor |
|---|---|
| Cobertura de líneas (módulos probados) | 98,7 % |
| Cobertura de ramas | 85,6 % |
| Tiempo promedio de respuesta de la API | 10 ms (máx. 102 ms) |
| Lighthouse inicio / tienda / login: rendimiento | 72 / **67** / 77 |
| Lighthouse inicio / tienda / login: accesibilidad | 96 / 94 / 95 |
| LCP inicio / tienda / login | **13,6 s** / 3,8 s / 3,6 s |
| CLS inicio / tienda / login | 0 / **0,40** / 0,21 |
| TBT inicio / tienda / login | 70 / 30 / 60 ms |
| Violaciones axe critical/serious (sin contar contraste) | 0 (antes de corregir: 4 reglas) |

Detalle de Lighthouse en `reports/lighthouse/resumen.md`. **La tienda (67) no alcanza
la meta de 70:** la causa probable es el CLS del footer (DEF-07). El inicio pasa el
puntaje, pero su LCP de 13,6 s se debe a un banner de 1,9 MB (DEF-06).

## 11. Defectos encontrados

| ID | Título | Severidad | Estado |
|---|---|---|---|
| DEF-01 | Clientes pueden modificar el catálogo | Crítica | Corregido y verificado |
| DEF-02 | Registro sin contraseña → 500 | Media | Corregido y verificado |
| DEF-03 | Login sin contraseña → 500 | Media | Corregido y verificado |
| DEF-04 | Contraste insuficiente | Media | Abierto (A11Y-05 `test.fail`) |
| DEF-05 | Búsqueda sensible a tildes | Media | Abierto (IA-02b `test.fail`) |
| DEF-06 | LCP de 13,6 s en el inicio | Media | Abierto |
| DEF-07 | CLS por el footer | Baja | Abierto |
| DEF-08 | Controles sin nombre accesible y anidados | Alta | Corregido y verificado |

Pasos para reproducir, esperado vs. obtenido y evidencia: [docs/defectos.md](defectos.md).

## 12. Conclusiones y lecciones aprendidas

- **Lo que mejoró el proyecto:** las pruebas negativas de API destaparon un
  agujero de seguridad crítico (DEF-01) que llevaba un `TODO` en el código y que
  ninguna prueba "de camino feliz" habría encontrado. Las pruebas de accesibilidad
  llevaron a nombrar todos los controles de la interfaz, y eso también hizo más
  robustos los locators de las E2E.
- **Aislar producción desde el diseño** fue la decisión más importante. Correr el
  backend real con base en memoria y bloquear las salidas permite probar a fondo sin
  miedo a cobrar, escribir correos o ensuciar la contabilidad.
- **TDD** obligó a separar la regla de stock en una función pura e inyectable, más
  fácil de probar y de reutilizar.
- **Limitaciones:** las pasarelas de pago, Google OAuth y los webhooks no se probaron
  de extremo a extremo. En el equipo Windows de desarrollo, Firefox no arrancó
  (OBS-01) y se usó Edge como segundo navegador local.
- **Trabajo futuro:** corregir DEF-04 a DEF-07; agregar pruebas de los webhooks de
  pago con firmas simuladas; subir este repo a GitHub para activar el pipeline y su
  badge; e incorporar los arreglos de DEF-01/02/03/08 a los repositorios reales de
  Kimju-Hogar mediante pull request.

## 13. Referencias y anexos

- Anexo A: [Plan de pruebas y matriz completa](plan-de-pruebas.md)
- Anexo B: [Registro de defectos](defectos.md)
- Anexo C: [Prompts IA](ia/prompts.md), [código generado](ia/generado/), [revisión crítica](ia/revision-critica.md)
- Reportes: `reports/coverage/`, `reports/newman/`, `reports/playwright/`, `reports/axe/`, `reports/lighthouse/`, `reports/tdd/`, `reports/consola/`
- Comandos: ver [README](../README.md)
- Documentación consultada: Playwright (playwright.dev), Jest (jestjs.io), Postman Learning Center, Newman y newman-reporter-htmlextra, axe-core (Deque), Lighthouse (developer.chrome.com), WCAG 2.1 (W3C).
- **Uso de IA:** se usó Claude Code como asistente en todo el proyecto (análisis del
  código, escritura de pruebas, configuración y documentación). En el Entregable 5 se
  usó además para generar las pruebas IA-01/02, como se documenta en §9. El equipo
  revisó, ejecutó y es responsable de cada prueba entregada.
