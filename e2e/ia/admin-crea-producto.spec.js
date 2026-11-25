/**
 * IA-01 (version final revisada). Origen: docs/ia/generado/ia01-admin-crea-producto.spec.js
 * Cambios frente al codigo generado: ver docs/ia/revision-critica.md
 */
const { test, expect } = require('../fixtures/test');
const { ESTADOS } = require('../data/datos');

test.describe('IA-01 Gestion de catalogo desde el panel', () => {
    test.use({ storageState: ESTADOS.admin });

    // Nombre unico por corrida: la prueba se ejecuta en varios navegadores
    // contra la misma base y no debe chocar con residuos de otra ejecucion.
    const producto = {
        nombre: `Portavelas Estrella IA ${Date.now()}`,
        precio: 18000,
        categoria: 'Decoración',
        stock: 6,
        descripcion: 'Creado por la prueba asistida por IA',
    };

    test.afterEach(async ({ eliminarProductosLlamados }) => {
        await eliminarProductosLlamados(producto.nombre, ESTADOS.admin);
    });

    test('IA-01 el admin crea un producto y queda visible en el panel y en la tienda', async ({ adminPage, shopPage }) => {
        // Arrange
        await adminPage.abrir();
        await expect(adminPage.titulo).toBeVisible();
        await adminPage.irAProductos();

        // Act
        await adminPage.crearProducto(producto);

        // Assert
        await expect(adminPage.modal).toBeHidden();
        const fila = adminPage.filaDe(producto.nombre);
        await expect(fila).toContainText(/\$18[.,]000/);
        await expect(fila).toContainText(`${producto.stock} un.`);
        await expect(fila).toContainText(producto.categoria);

        // Act
        await shopPage.abrir();
        await shopPage.filtrarPorCategoria(producto.categoria);

        // Assert
        await expect(shopPage.tarjeta(producto.nombre)).toBeVisible();
        await expect(shopPage.tarjeta(producto.nombre)).toContainText(/\$18[.,]000/);
    });
});
