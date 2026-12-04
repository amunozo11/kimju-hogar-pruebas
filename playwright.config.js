// @ts-check
const { defineConfig, devices } = require('@playwright/test');

const CI = !!process.env.CI;
const WEB = 'http://127.0.0.1:4173';

module.exports = defineConfig({
    testDir: './e2e',
    outputDir: 'test-results',
    // La base de pruebas es compartida (MongoDB en memoria): un worker evita
    // que dos escenarios modifiquen el mismo carrito al mismo tiempo.
    workers: 1,
    fullyParallel: false,
    forbidOnly: CI,
    retries: CI ? 2 : 1,
    timeout: 45_000,
    expect: { timeout: 10_000 },
    reporter: [
        ['list'],
        ['html', { outputFolder: 'reports/playwright', open: 'never' }],
        ['junit', { outputFile: 'reports/playwright/resultados.xml' }],
    ],
    use: {
        baseURL: WEB,
        testIdAttribute: 'data-testid',
        screenshot: 'only-on-failure',
        trace: 'on-first-retry',
        video: 'retain-on-failure',
        locale: 'es-CO',
        timezoneId: 'America/Bogota',
    },
    projects: [
        { name: 'setup', testMatch: /setup\/.*\.setup\.js/ },
        {
            name: 'chromium',
            testDir: './e2e/tests',
            use: { ...devices['Desktop Chrome'] },
            dependencies: ['setup'],
        },
        {
            // Segundo navegador en CI (Ubuntu). En el equipo Windows de
            // desarrollo el Firefox de Playwright no arranca (error SxS de
            // mozglue, ver docs/defectos.md), por eso localmente se usa Edge.
            name: 'firefox',
            testDir: './e2e/tests',
            use: { ...devices['Desktop Firefox'] },
            dependencies: ['setup'],
        },
        {
            name: 'msedge',
            testDir: './e2e/tests',
            use: { ...devices['Desktop Edge'], channel: 'msedge' },
            dependencies: ['setup'],
        },
        {
            name: 'ia',
            testDir: './e2e/ia',
            use: { ...devices['Desktop Chrome'] },
            dependencies: ['setup'],
        },
        {
            name: 'a11y',
            testDir: './e2e/a11y',
            use: { ...devices['Desktop Chrome'] },
            dependencies: ['setup'],
        },
    ],
    webServer: [
        {
            command: 'npm run server:test',
            url: 'http://127.0.0.1:5000/__test__/health',
            reuseExistingServer: !CI || !!process.env.PW_REUSE,
            timeout: 180_000,
        },
        {
            command: 'npm run serve:front',
            url: WEB,
            reuseExistingServer: !CI || !!process.env.PW_REUSE,
            timeout: 240_000,
        },
    ],
});
