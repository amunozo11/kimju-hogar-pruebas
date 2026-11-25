/**
 * FLUJO CRITICO 3: Carrito de compras y paso al checkout.
 * CP-12 a CP-14 del plan de pruebas.
 */
const { test, expect } = require('../fixtures/test');
const { ESTADOS, USUARIOS } = require('../data/datos');

test.describe('Carrito de compras', () => {
    test('CP-12 agregar un producto con variacion y cantidad desde el detalle', async ({ shopPage, productPage, cartDrawer, navbar }) => {
        // Arrange
        await shopPage.abrir();
        await shopPage.abrirProducto('Lámpara Luna LED');
        await productPage.elegirVariacion('Rosa');
        await productPage.aumentarCantidad(1);

        // Act
        await productPage.agregarAlCarrito();

        // Assert
        await expect(cartDrawer.panel).toBeVisible();
        await expect(cartDrawer.item('Lámpara Luna LED')).toContainText('Rosa');
        await expect(cartDrawer.cantidadDe('Lámpara Luna LED')).toHaveText('2');
        await expect(cartDrawer.subtotal).toHaveText(/\$130[.,]000/);
        await expect(navbar.contadorCarrito).toHaveText('2');
    });

    test('CP-13 cambiar cantidades y eliminar productos recalcula el subtotal', async ({ shopPage, cartDrawer, navbar }) => {
        // Arrange
        await shopPage.abrir();
        await shopPage.agregarRapido('Cojín Nube Rosa'); // 39.000
        await cartDrawer.cerrar();
        await shopPage.agregarRapido('Taza Kawaii Gatito'); // 25.000

        // Act
        await cartDrawer.aumentar('Taza Kawaii Gatito');

        // Assert
        await expect(cartDrawer.cantidadDe('Taza Kawaii Gatito')).toHaveText('2');
        await expect(cartDrawer.subtotal).toHaveText(/\$89[.,]000/);

        // Act
        await cartDrawer.eliminar('Cojín Nube Rosa');

        // Assert
        await expect(cartDrawer.items).toHaveCount(1);
        await expect(cartDrawer.subtotal).toHaveText(/\$50[.,]000/);
        await expect(navbar.contadorCarrito).toHaveText('2');
    });

    test.describe('con sesion de cliente', () => {
        test.use({ storageState: ESTADOS.cliente });

        test.beforeEach(async ({ vaciarCarritoRemoto }) => {
            await vaciarCarritoRemoto(ESTADOS.cliente);
        });

        test('CP-14 un cliente autenticado llega al checkout con su pedido y sus datos precargados', async ({ page, shopPage, productPage, cartDrawer, checkoutPage }) => {
            // Arrange
            await shopPage.abrir();
            await shopPage.abrirProducto('Cesta Tejida Multiusos');
            await productPage.agregarAlCarrito();

            // Act
            await cartDrawer.irAlCheckout();

            // Assert
            await expect(page).toHaveURL(/\/checkout$/);
            await expect(checkoutPage.titulo).toBeVisible();
            await expect(checkoutPage.resumen).toContainText('Cesta Tejida Multiusos');
            await expect(checkoutPage.resumen).toContainText('Qty: 1');
            await expect(checkoutPage.campoNombre).toHaveValue(USUARIOS.cliente.nombre);
            await expect(checkoutPage.botonPagar).toBeEnabled();
        });
    });
});
