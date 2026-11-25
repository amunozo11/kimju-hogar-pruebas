/**
 * Pagina /checkout (ruta protegida: requiere sesion).
 */
class CheckoutPage {
    /** @param {import('@playwright/test').Page} page */
    constructor(page) {
        this.page = page;
        this.titulo = page.getByRole('heading', { name: 'Pago y Envío' });
        this.resumen = page.getByTestId('checkout-summary');
        this.campoNombre = page.getByPlaceholder('Ej: Ana Pérez');
        this.campoDireccion = page.getByPlaceholder('Calle 123 # 45-67');
        this.campoTelefono = page.getByPlaceholder('300 123 4567');
        this.botonPagar = page.getByRole('button', { name: /Pagar con Wompi/ });
    }

    async abrir() {
        await this.page.goto('/checkout');
    }
}

module.exports = { CheckoutPage };
