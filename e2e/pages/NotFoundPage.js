/**
 * Pagina 404 (tambien es el destino de AdminRoute cuando el usuario no es admin).
 */
class NotFoundPage {
    /** @param {import('@playwright/test').Page} page */
    constructor(page) {
        this.page = page;
        this.titulo = page.getByRole('heading', { name: '¡Ups! Página no encontrada' });
        this.volverTienda = page.getByRole('link', { name: 'Volver a la Tienda' });
    }
}

module.exports = { NotFoundPage };
