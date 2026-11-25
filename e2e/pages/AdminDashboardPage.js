/**
 * Pagina /admin (Panel Administrativo) y su modal de producto.
 */
class AdminDashboardPage {
    /** @param {import('@playwright/test').Page} page */
    constructor(page) {
        this.page = page;
        this.titulo = page.getByRole('heading', { name: 'Panel Administrativo' });
        this.pestanaProductos = page.getByRole('button', { name: 'Products', exact: true });
        this.botonNuevoProducto = page.getByRole('button', { name: 'Nuevo Producto' });
        this.buscadorProductos = page.getByPlaceholder('Buscar producto...');
        this.filasProductos = page.getByRole('row');

        this.modal = page.getByRole('dialog', { name: /Nuevo Producto|Editar Producto/ });
        this.campoNombre = this.modal.getByLabel('Nombre');
        this.campoPrecio = this.modal.getByLabel('Precio');
        this.campoCategoria = this.modal.getByLabel('Categoría');
        this.campoStock = this.modal.getByLabel('Stock');
        this.campoDescripcion = this.modal.getByLabel('Descripción');
        this.campoVariaciones = this.modal.getByLabel('Variaciones');
        this.botonGuardar = this.modal.getByRole('button', { name: /Crear Producto|Guardar Cambios/ });
    }

    async abrir() {
        await this.page.goto('/admin');
    }

    async irAProductos() {
        await this.pestanaProductos.click();
    }

    /**
     * @param {{nombre: string, precio: number, categoria: string, stock: number, descripcion?: string, variaciones?: string}} datos
     */
    async crearProducto({ nombre, precio, categoria, stock, descripcion = '', variaciones = '' }) {
        await this.botonNuevoProducto.click();
        await this.campoNombre.fill(nombre);
        await this.campoPrecio.fill(String(precio));
        await this.campoCategoria.selectOption(categoria);
        await this.campoStock.fill(String(stock));
        await this.campoDescripcion.fill(descripcion);
        await this.campoVariaciones.fill(variaciones);
        await this.botonGuardar.click();
    }

    filaDe(nombreProducto) {
        return this.filasProductos.filter({ hasText: nombreProducto });
    }

    async buscarProducto(texto) {
        await this.buscadorProductos.fill(texto);
    }
}

module.exports = { AdminDashboardPage };
