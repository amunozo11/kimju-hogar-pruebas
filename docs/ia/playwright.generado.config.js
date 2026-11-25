// Ejecuta el codigo generado por la IA SIN EDITAR, con la misma configuracion
// regional que la suite real, para documentar que fallo y por que.
//   npx playwright test -c docs/ia/playwright.generado.config.js
// (requiere `npm run serve:all` y el proyecto setup ya ejecutado)
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
    testDir: './generado',
    outputDir: '../../test-results/ia-generado',
    workers: 1,
    retries: 0,
    reporter: [['list']],
    use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:4173', locale: 'es-CO', timezoneId: 'America/Bogota' },
});
