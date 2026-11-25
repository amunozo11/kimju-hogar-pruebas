/**
 * Panel lateral del carrito (CartDrawer), se abre desde la NavBar o al agregar.
 */
class CartDrawer {
    /** @param {import('@playwright/test').Page} page */
    constructor(page) {
        this.page = page;
        this.panel = page.getByRole('dialog', { name: 'Mi Carrito' });
        this.items = this.panel.getByTestId('cart-item');
        this.subtotal = this.panel.getByTestId('cart-subtotal');
        this.mensajeVacio = this.panel.getByRole('heading', { name: '¡Tu carrito está vacío!' });
        this.botonCerrar = this.panel.getByRole('button', { name: 'Cerrar carrito' });
        this.enlaceCheckout = this.panel.getByRole('link', { name: 'Checkout' });
        this.enlaceVerCarrito = this.panel.getByRole('link', { name: 'Ver Carrito' });
    }

    item(nombreProducto) {
        return this.items.filter({ hasText: nombreProducto });
    }

    cantidadDe(nombreProducto) {
        return this.item(nombreProducto).getByTestId('cart-item-quantity');
    }

    async aumentar(nombreProducto) {
        await this.item(nombreProducto).getByRole('button', { name: 'Aumentar cantidad' }).click();
    }

    async disminuir(nombreProducto) {
        await this.item(nombreProducto).getByRole('button', { name: 'Disminuir cantidad' }).click();
    }

    async eliminar(nombreProducto) {
        await this.item(nombreProducto).getByRole('button', { name: `Eliminar ${nombreProducto}` }).click();
    }

    async irAlCheckout() {
        await this.enlaceCheckout.click();
    }

    async cerrar() {
        await this.botonCerrar.click();
    }
}

module.exports = { CartDrawer };
