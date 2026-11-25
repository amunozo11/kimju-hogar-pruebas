/**
 * Captura los snapshots de accesibilidad (ARIA) de las pantallas que se le
 * dan como contexto al asistente de IA. Es la misma representacion que
 * Playwright MCP entrega al modelo con la herramienta browser_snapshot.
 *
 * Requiere los servidores de prueba arriba (npm run serve:all) y las sesiones
 * guardadas por el proyecto "setup" (e2e/.auth/*.json).
 *
 *   node scripts/ia/capturar-snapshots.js
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');

const WEB = 'http://127.0.0.1:4173';
const OUT = path.resolve(__dirname, '..', '..', 'docs', 'ia', 'snapshots');
const AUTH = path.resolve(__dirname, '..', '..', 'e2e', '.auth');

(async () => {
    fs.mkdirSync(OUT, { recursive: true });
    const browser = await chromium.launch();

    // Escenario IA-01: admin crea un producto desde el panel.
    const admin = await browser.newContext({ storageState: path.join(AUTH, 'admin.json'), viewport: { width: 1280, height: 900 } });
    await admin.route(/accounts\.google\.com/, (r) => r.abort());
    const pa = await admin.newPage();
    await pa.goto(`${WEB}/admin`);
    await pa.getByRole('heading', { name: 'Panel Administrativo' }).waitFor();
    await pa.getByRole('button', { name: 'Products', exact: true }).click();
    await pa.getByRole('button', { name: 'Nuevo Producto' }).waitFor();
    fs.writeFileSync(path.join(OUT, 'ia01-admin-productos.yml'), await pa.locator('main').ariaSnapshot());
    await pa.getByRole('button', { name: 'Nuevo Producto' }).click();
    await pa.getByRole('dialog').waitFor();
    fs.writeFileSync(path.join(OUT, 'ia01-modal-nuevo-producto.yml'), await pa.getByRole('dialog').ariaSnapshot());

    // Escenario IA-02: visitante busca desde la barra y usa una sugerencia.
    const visitante = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await visitante.route(/accounts\.google\.com/, (r) => r.abort());
    const pv = await visitante.newPage();
    await pv.goto(`${WEB}/`);
    // Nota: con 'lam' no aparece nada porque la busqueda distingue tildes
    // ('Lámpara'): hallazgo registrado como DEF-05.
    await pv.getByRole('navigation').getByPlaceholder('Buscar cositas...').fill('taz');
    await pv.getByTestId('search-suggestions').waitFor();
    fs.writeFileSync(path.join(OUT, 'ia02-navbar-sugerencias.yml'), await pv.getByRole('navigation').ariaSnapshot());

    await browser.close();
    console.log(`Snapshots guardados en ${OUT}`);
})();
