/**
 * Fixtures de Playwright: inyectan los Page Objects en cada prueba y bloquean
 * scripts de terceros que no forman parte de lo que se prueba.
 */
const fs = require('fs');
const base = require('@playwright/test');
const { NavBar } = require('../pages/NavBar');
const { LoginPage } = require('../pages/LoginPage');
const { RegisterPage } = require('../pages/RegisterPage');
const { ShopPage } = require('../pages/ShopPage');
const { ProductPage } = require('../pages/ProductPage');
const { CartDrawer } = require('../pages/CartDrawer');
const { CheckoutPage } = require('../pages/CheckoutPage');
const { NotFoundPage } = require('../pages/NotFoundPage');
const { AdminDashboardPage } = require('../pages/AdminDashboardPage');
const { API } = require('../data/datos');

const test = base.test.extend({
    // Google One Tap abre un iframe propio que tapa la pantalla de forma
    // intermitente: se bloquea para que las pruebas sean deterministas.
    bloquearTerceros: [
        async ({ context }, use) => {
            await context.route(/accounts\.google\.com|via\.placeholder\.com/, (ruta) => ruta.abort());
            await use();
        },
        { auto: true },
    ],

    navbar: async ({ page }, use) => use(new NavBar(page)),
    loginPage: async ({ page }, use) => use(new LoginPage(page)),
    registerPage: async ({ page }, use) => use(new RegisterPage(page)),
    shopPage: async ({ page }, use) => use(new ShopPage(page)),
    productPage: async ({ page }, use) => use(new ProductPage(page)),
    cartDrawer: async ({ page }, use) => use(new CartDrawer(page)),
    checkoutPage: async ({ page }, use) => use(new CheckoutPage(page)),
    notFoundPage: async ({ page }, use) => use(new NotFoundPage(page)),
    adminPage: async ({ page }, use) => use(new AdminDashboardPage(page)),

    /**
     * Deja vacio el carrito que el backend guarda para el usuario de un
     * storageState. Sin esto, un escenario hereda lo que agrego otro.
     */
    vaciarCarritoRemoto: async ({ request }, use) => {
        await use(async (rutaEstado) => {
            const estado = JSON.parse(fs.readFileSync(rutaEstado, 'utf8'));
            const token = estado.origins
                .flatMap((o) => o.localStorage)
                .find((item) => item.name === 'token').value;
            const r = await request.post(`${API}/api/users/cart`, { headers: { 'x-auth-token': token }, data: { cart: [] } });
            base.expect(r.ok()).toBeTruthy();
        });
    },
});

module.exports = { test, expect: base.expect };
