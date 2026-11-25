/**
 * Auditoria Lighthouse de 3 paginas clave contra el build de PRUEBAS local.
 * Usa el Chromium que instala Playwright, asi no depende de un Chrome del sistema.
 *
 * Salida: reports/lighthouse/<pagina>.html, <pagina>.json y resumen.md
 * Requiere los servidores arriba (lo hace `npm run lighthouse`).
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');

const WEB = 'http://127.0.0.1:4173';
const OUT = path.resolve(__dirname, '..', 'reports', 'lighthouse');
const PAGINAS = [
    { nombre: 'inicio', url: `${WEB}/` },
    { nombre: 'tienda', url: `${WEB}/shop` },
    { nombre: 'login', url: `${WEB}/login` },
];
const META_RENDIMIENTO = 70;

(async () => {
    const { default: lighthouse } = await import('lighthouse');
    const chromeLauncher = await import('chrome-launcher');

    fs.mkdirSync(OUT, { recursive: true });
    // En el equipo Windows de desarrollo los navegadores completos de
    // Playwright no arrancan (error SxS, ver docs/defectos.md, OBS-01): ahi se
    // usa Microsoft Edge. En CI (Linux) se usa el Chromium de Playwright.
    const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
    const navegador = process.env.LIGHTHOUSE_CHROME_PATH
        || (process.platform === 'win32' && fs.existsSync(EDGE) ? EDGE : chromium.executablePath());
    console.log(`[lighthouse] Navegador: ${navegador}`);
    const chrome = await chromeLauncher.launch({
        chromePath: navegador,
        chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'],
    });

    const filas = [];
    try {
        for (const { nombre, url } of PAGINAS) {
            const { lhr, report } = await lighthouse(
                url,
                { port: chrome.port, output: ['html', 'json'], logLevel: 'error' },
                { extends: 'lighthouse:default', settings: { onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'] } }
            );
            fs.writeFileSync(path.join(OUT, `${nombre}.html`), report[0]);
            fs.writeFileSync(path.join(OUT, `${nombre}.json`), report[1]);

            const a = lhr.audits;
            const puntaje = (c) => Math.round((lhr.categories[c].score || 0) * 100);
            filas.push({
                nombre,
                rendimiento: puntaje('performance'),
                accesibilidad: puntaje('accessibility'),
                practicas: puntaje('best-practices'),
                seo: puntaje('seo'),
                lcp: a['largest-contentful-paint'].displayValue,
                cls: a['cumulative-layout-shift'].displayValue,
                tbt: a['total-blocking-time'].displayValue,
                fcp: a['first-contentful-paint'].displayValue,
                peso: a['total-byte-weight'].displayValue,
            });
            console.log(`[lighthouse] ${nombre}: rendimiento ${puntaje('performance')} | accesibilidad ${puntaje('accessibility')}`);
        }
    } finally {
        await chrome.kill();
    }

    const md = [
        '# Lighthouse - resumen',
        '',
        `Fecha: ${new Date().toISOString()}  |  Perfil: movil por defecto de Lighthouse (Moto G Power, 4G lento, CPU x4)  |  Build de pruebas local`,
        '',
        '| Pagina | Rendimiento | Accesibilidad | Buenas practicas | SEO | LCP | CLS | TBT | FCP | Peso total |',
        '|---|---|---|---|---|---|---|---|---|---|',
        ...filas.map((f) => `| ${f.nombre} | ${f.rendimiento}${f.rendimiento < META_RENDIMIENTO ? ' ⚠️' : ''} | ${f.accesibilidad} | ${f.practicas} | ${f.seo} | ${f.lcp} | ${f.cls} | ${f.tbt} | ${f.fcp} | ${f.peso} |`),
        '',
        `Meta de rendimiento: ${META_RENDIMIENTO} o mas. Las paginas marcadas con ⚠️ quedan como hallazgo en docs/defectos.md.`,
    ].join('\n');
    fs.writeFileSync(path.join(OUT, 'resumen.md'), md);
    console.log(md);
})().catch((err) => {
    console.error('[lighthouse] Error:', err);
    process.exit(1);
});
