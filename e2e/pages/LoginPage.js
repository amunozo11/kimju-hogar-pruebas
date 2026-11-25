/**
 * Pagina /login
 */
class LoginPage {
    /** @param {import('@playwright/test').Page} page */
    constructor(page) {
        this.page = page;
        this.titulo = page.getByRole('heading', { name: '¡Hola de nuevo!' });
        this.campoEmail = page.getByLabel('Email');
        this.campoClave = page.getByLabel('Contraseña');
        this.botonIngresar = page.getByRole('button', { name: /Iniciar Sesión/ });
        this.alertaError = page.getByRole('alert');
        this.enlaceRegistro = page.getByRole('link', { name: 'Regístrate aquí' });
    }

    async abrir() {
        await this.page.goto('/login');
    }

    async login(email, clave) {
        await this.campoEmail.fill(email);
        await this.campoClave.fill(clave);
        await this.botonIngresar.click();
    }
}

module.exports = { LoginPage };
