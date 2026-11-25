/**
 * Pagina /product/:id (detalle de producto).
 */
class ProductPage {
    /** @param {import('@playwright/test').Page} page */
    constructor(page) {
        this.page = page;
        this.nombre = page.getByRole('heading', { level: 1 });
        this.precioFinal = page.getByTestId('product-price');
        this.precioAnterior = page.getByTestId('product-old-price');
        this.disponibilidad = page.getByTestId('product-stock');
        this.variaciones = page.getByRole('group', { name: 'Elige tu favorito:' });
        this.botonMas = page.getByRole('button', { name: 'Aumentar cantidad' });
        this.cantidad = page.getByTestId('product-quantity');
        this.botonAgregar = page.getByRole('button', { name: /Agregar al Carrito|¡Listo!/ });
        this.volverTienda = page.getByRole('link', { name: 'Volver a la tienda' });
    }

    async abrir(id) {
        await this.page.goto(`/product/${id}`);
    }

    async elegirVariacion(nombre) {
        await this.variaciones.getByRole('button', { name: nombre, exact: true }).click();
    }

    async aumentarCantidad(veces = 1) {
        for (let i = 0; i < veces; i += 1) await this.botonMas.click();
    }

    async agregarAlCarrito() {
        await this.botonAgregar.click();
    }
}

module.exports = { ProductPage };
