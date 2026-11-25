/**
 * Pagina /register
 */
class RegisterPage {
    /** @param {import('@playwright/test').Page} page */
    constructor(page) {
        this.page = page;
        this.titulo = page.getByRole('heading', { name: 'Únete a Nosotros' });
        this.campoNombre = page.getByPlaceholder('Nombre Completo');
        this.campoEmail = page.getByPlaceholder('Correo Electrónico');
        this.campoTelefono = page.getByPlaceholder('Teléfono');
        this.campoClave = page.getByPlaceholder('Contraseña', { exact: true });
        this.campoConfirmar = page.getByPlaceholder('Confirmar Contraseña');
        this.botonCrear = page.getByRole('button', { name: /Crear Cuenta/ });
        this.alertaError = page.getByRole('alert');
    }

    async abrir() {
        await this.page.goto('/register');
    }

    /**
     * @param {{nombre: string, email: string, telefono?: string, clave: string, confirmacion?: string}} datos
     */
    async registrar({ nombre, email, telefono = '3001234567', clave, confirmacion = clave }) {
        await this.campoNombre.fill(nombre);
        await this.campoEmail.fill(email);
        await this.campoTelefono.fill(telefono);
        await this.campoClave.fill(clave);
        await this.campoConfirmar.fill(confirmacion);
        await this.botonCrear.click();
    }
}

module.exports = { RegisterPage };
