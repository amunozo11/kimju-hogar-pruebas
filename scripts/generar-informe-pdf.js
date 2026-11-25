/**
 * Genera docs/Informe_ProyectoFinal_KimjuHogar.pdf a partir de:
 *   docs/informe-final.md + anexo A (plan-de-pruebas.md) + anexo B (defectos.md)
 *   node scripts/generar-informe-pdf.js
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');

const DOCS = path.resolve(__dirname, '..', 'docs');
const leer = (f) => fs.readFileSync(path.join(DOCS, f), 'utf8');

(async () => {
    const { marked } = await import('marked');
    const secciones = [
        leer('informe-final.md'),
        '# Anexo A · Plan de pruebas y matriz de casos\n\n' + leer('plan-de-pruebas.md').replace(/^# .*\n/, ''),
        '# Anexo B · Registro de defectos\n\n' + leer('defectos.md').replace(/^# .*\n/, ''),
        '# Anexo C · Revisión crítica de las pruebas asistidas por IA\n\n' + leer('ia/revision-critica.md').replace(/^# .*\n/, ''),
    ];
    const cuerpo = secciones.map((md) => `<section>${marked.parse(md)}</section>`).join('\n');

    const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Informe final - Kimju Hogar</title>
<style>
  @page { size: Letter; margin: 18mm 16mm; }
  body { font-family: "Segoe UI", Arial, sans-serif; font-size: 10.5pt; color: #1f2937; line-height: 1.45; }
  section + section { break-before: page; }
  h1 { color: #9d174d; font-size: 20pt; border-bottom: 3px solid #f9a8d4; padding-bottom: 4px; }
  h2 { color: #be185d; font-size: 14pt; margin-top: 20px; break-after: avoid; }
  h3 { color: #831843; font-size: 12pt; }
  table { border-collapse: collapse; width: 100%; margin: 8px 0 14px; font-size: 8.5pt; break-inside: auto; }
  tr { break-inside: avoid; }
  th, td { border: 1px solid #e5e7eb; padding: 4px 6px; vertical-align: top; text-align: left; }
  th { background: #fdf2f8; color: #831843; }
  code { background: #f3f4f6; padding: 1px 4px; border-radius: 3px; font-size: 8.5pt; }
  pre { background: #f9fafb; border: 1px solid #e5e7eb; padding: 8px; font-size: 8pt; white-space: pre-wrap; break-inside: avoid; }
  pre code { background: none; padding: 0; }
  blockquote { border-left: 4px solid #f9a8d4; margin: 8px 0; padding: 4px 10px; background: #fdf2f8; }
  a { color: #be185d; text-decoration: none; }
</style></head><body>${cuerpo}</body></html>`;

    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    const salida = path.join(DOCS, 'Informe_ProyectoFinal_KimjuHogar.pdf');
    await page.pdf({
        path: salida,
        format: 'Letter',
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: '<div style="font-size:7pt;width:100%;text-align:right;padding-right:16mm;color:#9ca3af">UPC · Ingeniería de Pruebas Automatizadas · Kimju Hogar</div>',
        footerTemplate: '<div style="font-size:7pt;width:100%;text-align:center;color:#9ca3af">Página <span class="pageNumber"></span> de <span class="totalPages"></span></div>',
        margin: { top: '20mm', bottom: '18mm', left: '16mm', right: '16mm' },
    });
    await browser.close();
    console.log(`PDF generado: ${salida}`);
})().catch((e) => { console.error(e); process.exit(1); });
