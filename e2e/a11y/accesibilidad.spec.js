/**
 * Accesibilidad automatizada con axe-core (WCAG 2.0/2.1 A y AA).
 *
 * - A11Y-01..04: cada pagina FALLA si hay violaciones "critical" o "serious".
 *   El contraste de color se mide aparte (A11Y-05) porque es un defecto
 *   conocido de la paleta de marca (DEF-04) que no se corrige en el codigo.
 * - A11Y-05: contraste de color en las 4 paginas. Marcada con test.fail():
 *   se espera que falle mientras DEF-04 siga abierto. Si alguien corrige la
 *   paleta, Playwright avisara que "paso inesperadamente" y habra que quitar
 *   la marca.
 *
 * El detalle completo queda en reports/axe/<pagina>.json y adjunto al reporte.
 */
const fs = require('fs');
const path = require('path');
const AxeBuilder = require('@axe-core/playwright').default;
const { test, expect } = require('../fixtures/test');

const SALIDA = path.join(__dirname, '..', '..', 'reports', 'axe');
const BLOQUEANTES = ['critical', 'serious'];
const REGLA_CONTRASTE = 'color-contrast';

const resumir = (violaciones) =>
    violaciones
        .filter((v) => BLOQUEANTES.includes(v.impact))
        .map((v) => ({ regla: v.id, impacto: v.impact, elementos: v.nodes.length, ayuda: v.help }));

async function auditar(page, nombre, testInfo) {
    const resultado = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();

    fs.mkdirSync(SALIDA, { recursive: true });
    fs.writeFileSync(path.join(SALIDA, `${nombre}.json`), JSON.stringify(resultado, null, 2));
    await testInfo.attach(`axe-${nombre}`, { body: JSON.stringify(resultado.violations, null, 2), contentType: 'application/json' });
    return resultado.violations;
}

/** Cada pagina sabe como abrirse y que elemento indica que termino de cargar. */
const PAGINAS = [
    { id: 'A11Y-01', nombre: 'inicio', titulo: 'pagina de inicio', abrir: async ({ page, navbar }) => { await page.goto('/'); await expect(navbar.botonCarrito).toBeVisible(); } },
    { id: 'A11Y-02', nombre: 'tienda', titulo: 'tienda', abrir: async ({ shopPage }) => { await shopPage.abrir(); await expect(shopPage.tarjetas.first()).toBeVisible(); } },
    { id: 'A11Y-03', nombre: 'login', titulo: 'inicio de sesion', abrir: async ({ loginPage }) => { await loginPage.abrir(); await expect(loginPage.titulo).toBeVisible(); } },
    {
        id: 'A11Y-04', nombre: 'detalle-producto', titulo: 'detalle de producto',
        abrir: async ({ shopPage, productPage }) => {
            await shopPage.abrir();
            await shopPage.abrirProducto('Lámpara Luna LED');
            await expect(productPage.botonAgregar).toBeVisible();
        },
    },
];

test.describe('Accesibilidad (axe-core)', () => {
    for (const pagina of PAGINAS) {
        test(`${pagina.id} ${pagina.titulo} sin violaciones criticas o serias`, async ({ page, navbar, shopPage, loginPage, productPage }, testInfo) => {
            // Arrange
            await pagina.abrir({ page, navbar, shopPage, loginPage, productPage });

            // Act
            const violaciones = await auditar(page, pagina.nombre, testInfo);

            // Assert
            const bloqueantes = resumir(violaciones.filter((v) => v.id !== REGLA_CONTRASTE));
            expect(bloqueantes).toEqual([]);
        });
    }

    test('A11Y-05 el contraste de color cumple WCAG AA en las 4 paginas (DEF-04)', async ({ page, navbar, shopPage, loginPage, productPage }, testInfo) => {
        test.fail(true, 'DEF-04 abierto: la paleta rosa/gris de la marca no alcanza 4.5:1. Ver docs/defectos.md');

        // Arrange
        const fallas = {};

        for (const pagina of PAGINAS) {
            await pagina.abrir({ page, navbar, shopPage, loginPage, productPage });

            // Act
            const contraste = await new AxeBuilder({ page }).withRules([REGLA_CONTRASTE]).analyze();
            fallas[pagina.nombre] = contraste.violations.reduce((n, v) => n + v.nodes.length, 0);
        }
        await testInfo.attach('contraste-por-pagina', { body: JSON.stringify(fallas, null, 2), contentType: 'application/json' });

        // Assert
        expect(fallas).toEqual({ inicio: 0, tienda: 0, login: 0, 'detalle-producto': 0 });
    });
});
