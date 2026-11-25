# Prompts usados para las pruebas E2E asistidas por IA

Herramienta: **Claude Code (modelo Claude Opus 5.5)**. Como contexto de la
página se usaron los snapshots de accesibilidad de `docs/ia/snapshots/`,
capturados con `scripts/ia/capturar-snapshots.js`. Es la misma representación
que entrega la herramienta `browser_snapshot` de Playwright MCP.

> **Declaración de uso de IA.** En la sesión donde se generaron estas pruebas
> no estaba disponible el servidor Playwright MCP como herramienta del
> asistente: los snapshots se obtuvieron con un script de Playwright y se le
> pasaron al modelo dentro del prompt. El repositorio incluye `.mcp.json`
> con Playwright MCP configurado. Si el docente exige evidencia con MCP, se
> repiten los mismos prompts en Claude Code o VS Code con ese servidor activo
> y se reemplaza `docs/ia/generado/` con lo que devuelva.

---

## IA-01 · El admin crea un producto y aparece en la tienda

```text
ROL
Eres un ingeniero de automatización QA con experiencia en Playwright y JavaScript.

CONTEXTO
- Aplicación: tienda online "Kimju Hogar" (React + Vite), servida en el baseURL
  http://127.0.0.1:4173 que ya está configurado en playwright.config.js.
- Ya existe una sesión de administrador guardada en e2e/.auth/admin.json.
- Adjunto el snapshot ARIA de /admin con la pestaña "Products" abierta
  (ia01-admin-productos.yml) y el del modal "Nuevo Producto"
  (ia01-modal-nuevo-producto.yml).
- La categoría "Decoración" ya existe.

TAREA
Escribe una prueba E2E en la que un administrador crea el producto
"Portavelas Estrella IA" (precio 18000, categoría Decoración, stock 6) desde
el panel, y verifica que aparece en la tabla de productos del panel y en la
tienda pública /shop.

RESTRICCIONES
- JavaScript (CommonJS) con @playwright/test.
- Prohibido waitForTimeout; solo aserciones web-first (await expect(locator)...).
- Prioridad de locators: getByRole, getByLabel, getByPlaceholder, getByText,
  getByTestId. Nada de XPath; CSS solo si no hay alternativa.
- Para elegir un elemento de una lista usa filter({ hasText }), nunca nth().
- Marca los bloques Arrange, Act y Assert con comentarios.

FORMATO DE SALIDA
Un único archivo .spec.js completo, sin explicaciones adicionales.
```

---

## IA-02 · Búsqueda con sugerencias desde la barra de navegación

```text
ROL
Eres un ingeniero de automatización QA con experiencia en Playwright y JavaScript.

CONTEXTO
- Aplicación: tienda online "Kimju Hogar" (React + Vite), baseURL
  http://127.0.0.1:4173.
- Adjunto el snapshot ARIA de la barra de navegación después de escribir "taz"
  en el buscador (ia02-navbar-sugerencias.yml). Las sugerencias se piden a la
  API a partir del tercer carácter.
- Existe el producto "Taza Kawaii Gatito" (precio 25000) y el producto
  "Lámpara Luna LED".

TAREA
Escribe las pruebas E2E del autocompletado del buscador de la barra:
1. Un visitante escribe "taz", elige la sugerencia "Taza Kawaii Gatito" y llega
   a su página de detalle con el nombre y el precio correctos.
2. Un visitante escribe el nombre de un producto SIN tilde ("lampara") y debe
   ver la sugerencia "Lámpara Luna LED" (los clientes no siempre escriben tildes).

RESTRICCIONES
- JavaScript (CommonJS) con @playwright/test.
- Prohibido waitForTimeout; solo aserciones web-first.
- Prioridad de locators: getByRole, getByLabel, getByPlaceholder, getByText,
  getByTestId. Nada de XPath; CSS solo si no hay alternativa.
- Para elegir un elemento de una lista usa filter({ hasText }), nunca nth().
- Marca los bloques Arrange, Act y Assert con comentarios.

FORMATO DE SALIDA
Un único archivo .spec.js completo, sin explicaciones adicionales.
```
