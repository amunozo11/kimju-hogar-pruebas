# Revisión crítica de las pruebas generadas por IA

| Archivo | Contenido |
|---|---|
| `docs/ia/prompts.md` | Prompts completos (rol, contexto, tarea, restricciones y formato) |
| `docs/ia/snapshots/*.yml` | Contexto ARIA que se le dio al modelo |
| `docs/ia/generado/*.spec.js` | Código **tal como lo devolvió la IA**, sin editar |
| `docs/ia/ejecucion-codigo-generado.txt` | Salida real de ejecutar ese código sin cambios |
| `e2e/ia/*.spec.js` | Versión final revisada, integrada al POM del proyecto |

## Resultado de ejecutar el código generado sin editar

```
npx playwright test -c docs/ia/playwright.generado.config.js
  ✘ admin crea un producto y aparece en la tienda           -> Expected "$18,000"  Received "...$18.000..."
  ✘ muestra sugerencias y abre el detalle del producto      -> getByText('$25,000') no encontrado
  ✓ encuentra productos aunque se escriban sin tilde        -> FALSO POSITIVO (ver abajo)
  2 failed, 1 passed
```

Ojo: la segunda prueba llegó al detalle de la taza y falló recién en el precio. El
problema de fondo es peor que el formato, y está en la fila 6.

## Tabla de revisión

| # | Prueba | Qué hizo bien la IA | Qué hubo que corregir | Por qué |
|---|---|---|---|---|
| 1 | IA-01 | Usó `getByRole` con el nombre accesible de cada campo (`textbox "Nombre"`, `spinbutton "Precio"`), todo tomado del snapshot. Limitó los campos al `dialog`. Usó `filter({ hasText })` para la fila. Respetó AAA y no usó `waitForTimeout`. | **Datos inventados por el formato:** esperó `$18,000`. | El snapshot se capturó con un navegador en inglés y la suite corre con `locale: 'es-CO'`, donde el precio es `$18.000`. Se cambió por una regex que acepta ambos separadores: `/\$18[.,]000/`. |
| 2 | IA-01 | — | **Datos de prueba no aislados:** nombre fijo y sin limpieza. | La prueba corre en 2 navegadores contra la misma base. Con el nombre fijo, la segunda ejecución encuentra 2 filas y la aserción se vuelve ambigua. Ahora el nombre lleva `Date.now()` y un `afterEach` borra el producto por la API. |
| 3 | IA-01 | — | **Aserción débil en la tienda:** `page.getByText(nombre)` en toda la página. | Podía coincidir con cualquier texto de la página. Ahora se filtra por la categoría y se valida la tarjeta concreta (`shopPage.tarjeta(nombre)`) junto con su precio. |
| 4 | IA-01 | — | **Locators en el spec, sin POM.** | El enunciado exige que los locators vivan solo en los page objects. Se creó `AdminDashboardPage` con la acción de negocio `crearProducto(datos)` y el spec usa fixtures. |
| 5 | IA-02a | Encontró el buscador por su nombre accesible (`Buscar productos`) y validó URL y título. | **Mismo problema de formato:** `$25,000`. Además `getByText(precio)` en toda la página es una aserción débil. | Se valida el precio en `productPage.precioFinal` (`data-testid`) con regex. |
| 6 | IA-02a | — | **La prueba no probaba el autocompletado.** `getByRole('link', { name: /Taza Kawaii Gatito/ })` busca en toda la página. | El inicio muestra los 4 productos más recientes y la taza es uno de ellos. Justo después de `fill('taz')` las sugerencias todavía no habían llegado de la API, así que el único enlace era la **tarjeta del inicio** y la prueba navegó por ahí (verificado: hay 1 enlace "Taza Kawaii Gatito" en `/` sin escribir nada). Ahora se busca solo dentro de la lista de sugerencias (`navbar.sugerencia(nombre)`), que además espera a que aparezca. |
| 7 | IA-02b | Propuso un caso valioso que no estaba en la suite: buscar sin tilde. | **Falso positivo:** la prueba **pasó** con un defecto real presente. | La "Lámpara Luna LED" también está entre los 4 productos del inicio, así que el enlace era visible aunque el autocompletado no mostrara nada. Al consultar la API, `GET /api/products?search=lampara` devuelve `[]`: es el **DEF-05**. La versión final busca solo dentro de las sugerencias y queda marcada `test.fail()` hasta que se corrija el defecto. |
| 8 | Ambas | Siguió todas las restricciones del prompt: nada de XPath, CSS, `nth()` ni esperas fijas. | — | Pedir explícitamente las reglas del curso en el prompt funcionó. |

## Reflexión: cuándo conviene usar la IA

- **Sí conviene** para el primer borrador. Con un snapshot ARIA la IA elige muy bien
  los locators por rol y nombre, y sugiere escenarios que el equipo no había pensado
  (IA-02b destapó DEF-05).
- **No reemplaza la revisión.** De 3 pruebas, 2 fallaron por datos derivados del
  contexto (el formato regional), una de ellas **ni siquiera ejercitaba la
  funcionalidad** que decía probar, y la tercera **pasó cuando debía fallar**.
  Una prueba verde no es una prueba correcta: hay que ver la prueba fallar al menos
  una vez, o confirmar el comportamiento por otro camino (aquí, la API).
- **El contexto manda.** La IA no conocía el POM, los fixtures ni la configuración
  regional porque el prompt no los incluía. Darle el código de `e2e/pages/` y
  `playwright.config.js` habría evitado los puntos 1, 4 y 5.
