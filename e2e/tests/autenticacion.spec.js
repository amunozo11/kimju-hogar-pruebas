/**
 * FLUJO CRITICO 1: Autenticacion y control de acceso.
 * CP-01, CP-02 (DDT), CP-03, CP-04, CP-05, CP-06 del plan de pruebas.
 */
const { test, expect } = require('../fixtures/test');
const { USUARIOS, ESTADOS, LOGINS_INVALIDOS } = require('../data/datos');

test.describe('Autenticacion', () => {
    test('CP-01 un cliente registrado inicia sesion y ve su inicial en la barra', async ({ page, loginPage, navbar }) => {
        // Arrange
        const { email, clave, nombre } = USUARIOS.cliente;
        await loginPage.abrir();

        // Act
        await loginPage.login(email, clave);

        // Assert
        await expect(page).toHaveURL('/');
        await expect(navbar.menuUsuario).toHaveText(nombre.charAt(0));
        await expect(navbar.menuUsuario).toHaveAccessibleName(`Mi cuenta (${nombre})`);
        await expect(navbar.enlaceIngresar).toBeHidden();
    });

    // CP-02: Data Driven, un escenario por cada fila de LOGINS_INVALIDOS.
    for (const { caso, email, clave, mensaje } of LOGINS_INVALIDOS) {
        test(`CP-02 login rechazado con ${caso} (negativo, DDT)`, async ({ page, loginPage, navbar }) => {
            // Arrange
            await loginPage.abrir();

            // Act
            await loginPage.login(email, clave);

            // Assert
            await expect(loginPage.alertaError).toHaveText(mensaje);
            await expect(page).toHaveURL(/\/login$/);
            await expect(navbar.menuUsuario).toBeHidden();
        });
    }

    test('CP-03 un visitante crea una cuenta y queda con la sesion iniciada', async ({ page, registerPage, navbar }) => {
        // Arrange
        const nuevo = { nombre: 'Valentina E2E', email: `valentina.${Date.now()}@kimju.test`, clave: 'Clave#Segura2026' };
        await registerPage.abrir();

        // Act
        await registerPage.registrar(nuevo);

        // Assert
        await expect(page).toHaveURL('/');
        await expect(navbar.menuUsuario).toHaveText('V');
    });

    test('CP-04 el registro muestra error si las contrasenas no coinciden (negativo)', async ({ page, registerPage }) => {
        // Arrange
        await registerPage.abrir();

        // Act
        await registerPage.registrar({
            nombre: 'Error E2E',
            email: `error.${Date.now()}@kimju.test`,
            clave: 'Clave#Segura2026',
            confirmacion: 'OtraClave#2026',
        });

        // Assert
        await expect(registerPage.alertaError).toHaveText('Las contraseñas no coinciden');
        await expect(page).toHaveURL(/\/register$/);
    });

    test('CP-05 un visitante sin sesion es enviado al login al abrir el checkout (negativo)', async ({ page, checkoutPage, loginPage }) => {
        // Arrange
        const rutaProtegida = '/checkout';

        // Act
        await page.goto(rutaProtegida);

        // Assert
        await expect(page).toHaveURL(/\/login$/);
        await expect(loginPage.titulo).toBeVisible();
        await expect(checkoutPage.titulo).toBeHidden();
    });

    test.describe('con sesion de cliente', () => {
        test.use({ storageState: ESTADOS.cliente });

        test('CP-06 un cliente no puede entrar al panel de administracion (negativo)', async ({ page, adminPage, notFoundPage }) => {
            // Arrange
            const rutaAdmin = '/admin';

            // Act
            await page.goto(rutaAdmin);

            // Assert
            await expect(notFoundPage.titulo).toBeVisible();
            await expect(adminPage.titulo).toBeHidden();
        });

        test('CP-07 cerrar sesion devuelve la barra al estado de visitante', async ({ page, navbar }) => {
            // Arrange
            await page.goto('/');
            await expect(navbar.menuUsuario).toBeVisible();

            // Act
            await navbar.cerrarSesion();

            // Assert
            await expect(navbar.enlaceIngresar).toBeVisible();
            await expect(navbar.menuUsuario).toBeHidden();
        });
    });
});
