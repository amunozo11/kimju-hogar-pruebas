/**
 * Pagina /shop (catalogo con filtros por categoria y buscador).
 */
class ShopPage {
    /** @param {import('@playwright/test').Page} page */
    constructor(page) {
        this.page = page;
        this.titulo = page.getByRole('heading', { name: 'Tienda', level: 1 });
        this.buscador = page.getByRole('main').getByPlaceholder('Buscar cositas...');
        this.filtros = page.getByRole('complementary');
        this.tarjetas = page.getByTestId('product-card');
        this.mensajeSinResultados = page.getByText('No se encontraron productos');
        this.botonVerTodos = page.getByRole('button', { name: 'Ver todos los productos' });
    }

    async abrir() {
        await this.page.goto('/shop');
    }

    async filtrarPorCategoria(categoria) {
        await this.filtros.getByRole('button').filter({ hasText: categoria }).click();
    }

    async buscar(texto) {
        await this.buscador.fill(texto);
    }

    tarjeta(nombreProducto) {
        return this.tarjetas.filter({ hasText: nombreProducto });
    }

    async abrirProducto(nombreProducto) {
        await this.tarjeta(nombreProducto).getByRole('link', { name: nombreProducto }).click();
    }

    async agregarRapido(nombreProducto) {
        await this.tarjeta(nombreProducto).getByRole('button', { name: `Añadir ${nombreProducto} al carrito` }).click();
    }
}

module.exports = { ShopPage };
