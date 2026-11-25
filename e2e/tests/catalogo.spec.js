/**
 * FLUJO CRITICO 2: Catalogo (listado, filtros, busqueda y detalle).
 * CP-08 a CP-11 del plan de pruebas.
 */
const { test, expect } = require('../fixtures/test');
const { PRODUCTOS_VISIBLES, PRODUCTOS_OCULTOS } = require('../data/datos');

test.describe('Catalogo', () => {
    test.beforeEach(async ({ shopPage }) => {
        await shopPage.abrir();
        await expect(shopPage.titulo).toBeVisible();
    });

    test('CP-08 la tienda solo muestra productos activos, con stock y de Kimju Hogar', async ({ shopPage }) => {
        // Arrange
        const ocultos = Object.values(PRODUCTOS_OCULTOS);

        // Act
        const tarjetas = shopPage.tarjetas;

        // Assert
        await expect(tarjetas).toHaveCount(PRODUCTOS_VISIBLES.length);
        for (const nombre of ocultos) {
            await expect(shopPage.tarjeta(nombre)).toHaveCount(0);
        }
    });

    test('CP-09 filtrar por la categoria Cocina deja solo productos de cocina', async ({ shopPage }) => {
        // Arrange
        const productosDeCocina = ['Taza Kawaii Gatito', 'Set de Frascos Herméticos'];

        // Act
        await shopPage.filtrarPorCategoria('Cocina');

        // Assert
        await expect(shopPage.tarjetas).toHaveCount(productosDeCocina.length);
        for (const nombre of productosDeCocina) {
            await expect(shopPage.tarjeta(nombre)).toBeVisible();
        }
    });

    test('CP-10 una busqueda sin coincidencias muestra el estado vacio y permite volver al catalogo (negativo)', async ({ shopPage }) => {
        // Arrange
        const terminoInexistente = 'unicornio volador';

        // Act
        await shopPage.buscar(terminoInexistente);

        // Assert
        await expect(shopPage.mensajeSinResultados).toBeVisible();
        await expect(shopPage.tarjetas).toHaveCount(0);

        // Act
        await shopPage.botonVerTodos.click();

        // Assert
        await expect(shopPage.tarjetas).toHaveCount(PRODUCTOS_VISIBLES.length);
        await expect(shopPage.buscador).toHaveValue('');
    });

    test('CP-11 el detalle muestra el precio con descuento y las unidades disponibles', async ({ shopPage, productPage }) => {
        // Arrange
        const producto = 'Set de Frascos Herméticos'; // 48.000 con 10% de descuento, 8 unidades

        // Act
        await shopPage.abrirProducto(producto);

        // Assert
        await expect(productPage.nombre).toHaveText(producto);
        await expect(productPage.precioAnterior).toHaveText(/\$48[.,]000/);
        await expect(productPage.precioFinal).toHaveText(/\$43[.,]200/);
        await expect(productPage.disponibilidad).toHaveText('8 unidades en stock');
    });
});
