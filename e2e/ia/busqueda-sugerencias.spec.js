/**
 * IA-02 (version final revisada). Origen: docs/ia/generado/ia02-busqueda-sugerencias.spec.js
 * Cambios frente al codigo generado: ver docs/ia/revision-critica.md
 */
const { test, expect } = require('../fixtures/test');

test.describe('IA-02 Autocompletado del buscador de la barra', () => {
    test.beforeEach(async ({ page, navbar }) => {
        await page.goto('/');
        await expect(navbar.buscador).toBeVisible();
    });

    test('IA-02a escribir "taz" sugiere la taza y lleva a su detalle', async ({ navbar, productPage }) => {
        // Arrange
        const producto = 'Taza Kawaii Gatito';

        // Act
        await navbar.escribirBusqueda('taz');
        await navbar.elegirSugerencia(producto);

        // Assert
        await expect(productPage.nombre).toHaveText(producto);
        await expect(productPage.precioFinal).toHaveText(/\$25[.,]000/);
        await expect(navbar.sugerencias).toBeHidden();
    });

    test('IA-02b la busqueda sin tilde sugiere "Lámpara Luna LED" (DEF-05)', async ({ navbar }) => {
        test.fail(true, 'DEF-05 abierto: la API busca con $regex sensible a tildes; "lampara" devuelve 0 resultados.');

        // Arrange
        const terminoSinTilde = 'lampara';

        // Act
        await navbar.escribirBusqueda(terminoSinTilde);

        // Assert
        await expect(navbar.sugerencia('Lámpara Luna LED')).toBeVisible();
    });
});
