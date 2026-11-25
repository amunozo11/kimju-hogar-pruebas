// CODIGO GENERADO POR LA IA - SIN EDITAR (respuesta al prompt IA-01)
const { test, expect } = require('@playwright/test');

test.use({ storageState: 'e2e/.auth/admin.json' });

test('admin crea un producto y aparece en la tienda', async ({ page }) => {
  // Arrange
  const producto = { nombre: 'Portavelas Estrella IA', precio: '18000', categoria: 'Decoración', stock: '6' };
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Products' }).click();

  // Act
  await page.getByRole('button', { name: 'Nuevo Producto' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nuevo Producto' });
  await dialog.getByRole('textbox', { name: 'Nombre' }).fill(producto.nombre);
  await dialog.getByRole('spinbutton', { name: 'Precio' }).fill(producto.precio);
  await dialog.getByRole('combobox', { name: 'Categoría' }).selectOption(producto.categoria);
  await dialog.getByRole('spinbutton', { name: 'Stock' }).fill(producto.stock);
  await dialog.getByRole('button', { name: 'Crear Producto' }).click();

  // Assert
  await expect(dialog).toBeHidden();
  const fila = page.getByRole('row').filter({ hasText: producto.nombre });
  await expect(fila).toBeVisible();
  await expect(fila).toContainText('$18,000');

  await page.goto('/shop');
  await expect(page.getByText(producto.nombre)).toBeVisible();
});
