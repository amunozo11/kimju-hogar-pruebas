// CODIGO GENERADO POR LA IA - SIN EDITAR (respuesta al prompt IA-02)
const { test, expect } = require('@playwright/test');

test.describe('Buscador de la barra de navegacion', () => {
  test('muestra sugerencias y abre el detalle del producto elegido', async ({ page }) => {
    // Arrange
    await page.goto('/');
    const buscador = page.getByRole('textbox', { name: 'Buscar productos' });

    // Act
    await buscador.fill('taz');
    await page.getByRole('link', { name: /Taza Kawaii Gatito/ }).click();

    // Assert
    await expect(page).toHaveURL(/\/product\//);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Taza Kawaii Gatito');
    await expect(page.getByText('$25,000')).toBeVisible();
  });

  test('encuentra productos aunque se escriban sin tilde', async ({ page }) => {
    // Arrange
    await page.goto('/');
    const buscador = page.getByRole('textbox', { name: 'Buscar productos' });

    // Act
    await buscador.fill('lampara');

    // Assert
    await expect(page.getByRole('link', { name: /Lámpara Luna LED/ })).toBeVisible();
  });
});
