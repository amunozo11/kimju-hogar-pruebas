/**
 * Proyecto "setup": reinicia la base de pruebas y guarda las sesiones de
 * cliente y admin en storageState para reutilizarlas en todos los escenarios.
 */
const { test: setup, expect } = require('../fixtures/test');
const { API, USUARIOS, ESTADOS } = require('../data/datos');

setup('reiniciar la base de pruebas con los datos semilla', async ({ request }) => {
    // Arrange
    const url = `${API}/__test__/reset`;

    // Act
    const respuesta = await request.post(url);

    // Assert
    expect(respuesta.ok()).toBeTruthy();
});

for (const rol of ['cliente', 'admin']) {
    setup(`guardar la sesion de ${rol}`, async ({ page, loginPage, navbar }) => {
        // Arrange
        const { email, clave } = USUARIOS[rol];
        await loginPage.abrir();

        // Act
        await loginPage.login(email, clave);

        // Assert
        await expect(navbar.menuUsuario).toBeVisible();
        await page.context().storageState({ path: ESTADOS[rol] });
    });
}
