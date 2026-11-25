/**
 * Barra de navegacion superior (componente presente en todas las paginas).
 */
class NavBar {
    /** @param {import('@playwright/test').Page} page */
    constructor(page) {
        this.page = page;
        this.root = page.getByRole('navigation');
        this.enlaceTienda = this.root.getByRole('link', { name: 'Tienda', exact: true });
        this.enlaceIngresar = this.root.getByRole('link', { name: 'Ingresar' });
        this.menuUsuario = this.root.getByTestId('user-menu');
        this.botonCerrarSesion = this.root.getByRole('button', { name: 'Cerrar Sesión' });
        this.botonCarrito = this.root.getByTestId('cart-button');
        this.contadorCarrito = this.root.getByTestId('cart-count');
        this.buscador = this.root.getByPlaceholder('Buscar cositas...');
        this.sugerencias = this.root.getByTestId('search-suggestions');
    }

    async irATienda() {
        await this.enlaceTienda.click();
    }

    async abrirCarrito() {
        await this.botonCarrito.click();
    }

    async cerrarSesion() {
        await this.botonCerrarSesion.click();
    }

    async escribirBusqueda(texto) {
        await this.buscador.fill(texto);
    }

    /** Sugerencia del autocompletado (solo dentro de la lista desplegable). */
    sugerencia(nombreProducto) {
        return this.sugerencias.getByRole('link').filter({ hasText: nombreProducto });
    }

    async elegirSugerencia(nombreProducto) {
        await this.sugerencia(nombreProducto).click();
    }
}

module.exports = { NavBar };
