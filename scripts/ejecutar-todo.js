/**
 * Ejecuta TODAS las suites con un solo comando y levantando los servidores
 * UNA sola vez (antes cada suite levantaba los suyos y recompilaba el frontend).
 *
 *   npm run test:todo                 unitarias + API + E2E (2 navegadores) + IA + axe + Lighthouse
 *   npm run test:todo -- --rapido     unitarias + API + E2E solo Chromium + IA + axe (sin Lighthouse)
 *   npm run test:todo -- --abrir      ademas abre reports/index.html al terminar
 *
 * Mientras compila el frontend y arranca MongoDB en memoria, ya corren las
 * pruebas unitarias (no necesitan servidor). Al final deja reports/index.html
 * con el resumen y los enlaces a todos los reportes. Sale con codigo 1 si
 * alguna etapa fallo.
 */
const { spawn, spawnSync, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const REPORTES = path.join(RAIZ, 'reports');
const CONSOLA = path.join(REPORTES, 'consola');
const API_HEALTH = 'http://127.0.0.1:5000/__test__/health';
const WEB = 'http://127.0.0.1:4173';
const ES_WINDOWS = process.platform === 'win32';
const args = new Set(process.argv.slice(2));
const RAPIDO = args.has('--rapido');
const ABRIR = args.has('--abrir');

fs.mkdirSync(CONSOLA, { recursive: true });

// ----------------------------------------------------------------- utilidades
const t0 = Date.now();
const seg = (ms) => `${(ms / 1000).toFixed(1)} s`;
const log = (msg) => console.log(`\n\x1b[35m▶ ${msg}\x1b[0m`);

const responde = async (url) => {
    try {
        const r = await fetch(url, { signal: AbortSignal.timeout(2000) });
        return r.ok;
    } catch {
        return false;
    }
};

const esperar = async (url, maxSeg, proc) => {
    const limite = Date.now() + maxSeg * 1000;
    while (Date.now() < limite) {
        if (await responde(url)) return;
        if (proc && proc.exitCode !== null) throw new Error(`El proceso de ${url} termino antes de estar listo (codigo ${proc.exitCode}).`);
        await new Promise((r) => setTimeout(r, 500));
    }
    throw new Error(`${url} no respondio en ${maxSeg} s`);
};

/** Ejecuta un comando, lo muestra en vivo y guarda la salida en reports/consola. */
const correr = (nombre, comando, env = {}) =>
    new Promise((resolve) => {
        const inicio = Date.now();
        const salida = [];
        const p = spawn(comando, {
            cwd: RAIZ,
            shell: true,
            env: { ...process.env, FORCE_COLOR: '0', ...env },
        });
        const guardar = (d) => {
            const texto = d.toString();
            salida.push(texto);
            process.stdout.write(texto);
        };
        p.stdout.on('data', guardar);
        p.stderr.on('data', guardar);
        p.on('close', (codigo) => {
            const texto = salida.join('');
            fs.writeFileSync(path.join(CONSOLA, `${nombre}.txt`), texto);
            resolve({ nombre, ok: codigo === 0, codigo, ms: Date.now() - inicio, texto });
        });
    });

/** Proceso de larga duracion (servidores). Se guarda para matarlo al final. */
const procesos = [];
const servidor = (nombre, comando, argumentos, cwd) => {
    const archivo = fs.createWriteStream(path.join(CONSOLA, `servidor-${nombre}.txt`));
    const p = spawn(comando, argumentos, { cwd, env: { ...process.env, FORCE_COLOR: '0' }, detached: !ES_WINDOWS });
    p.stdout.pipe(archivo);
    p.stderr.pipe(archivo);
    procesos.push(p);
    return p;
};

const apagarServidores = () => {
    for (const p of procesos) {
        if (p.exitCode !== null) continue;
        try {
            if (ES_WINDOWS) spawnSync('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore' });
            else process.kill(-p.pid, 'SIGTERM');
        } catch { /* ya termino */ }
    }
};
process.on('SIGINT', () => { apagarServidores(); process.exit(130); });

const segundoNavegador = () => {
    if (RAPIDO) return null;
    const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
    // En Windows se prefiere Edge: el Firefox de Playwright no arranca en
    // algunos equipos (ver docs/defectos.md, OBS-01).
    if (ES_WINDOWS && fs.existsSync(edge)) return 'msedge';
    return 'firefox';
};

// ------------------------------------------------------------- extraccion
const numero = (re, texto) => {
    const m = texto.match(re);
    return m ? Number(m[1]) : null;
};

const resumenJest = (r) => {
    let lineas = null;
    try {
        lineas = JSON.parse(fs.readFileSync(path.join(REPORTES, 'coverage', 'coverage-summary.json'), 'utf8')).total.lines.pct;
    } catch { /* sin cobertura */ }
    return {
        detalle: `${numero(/Tests:\s+(?:\d+ failed, )?(\d+) passed/, r.texto) ?? '?'} de ${numero(/Tests:.*?(\d+) total/, r.texto) ?? '?'} pruebas` +
            (lineas !== null ? ` · cobertura de líneas ${lineas} %` : ''),
        enlaces: [['Cobertura (HTML)', 'coverage/index.html']],
    };
};

const resumenNewman = (r) => {
    const filas = [...r.texto.matchAll(/assertions\s*│\s*(\d+)\s*│\s*(\d+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    const total = filas.reduce((a, [t]) => a + t, 0);
    const fallas = filas.reduce((a, [, f]) => a + f, 0);
    return {
        detalle: `${total - fallas} de ${total} aserciones (CRUD + negativos + DDT)`,
        enlaces: [['API REST (htmlextra)', 'newman/kimju-api.html'], ['Login DDT (htmlextra)', 'newman/kimju-api-ddt.html']],
    };
};

const resumenPlaywright = (r) => {
    const pasaron = numero(/(\d+) passed/, r.texto) ?? 0;
    const fallaron = numero(/(\d+) failed/, r.texto) ?? 0;
    const inestables = numero(/(\d+) flaky/, r.texto) ?? 0;
    const esperados = (r.texto.match(/^\s+(?:x|✘)\s+\d+/gm) || []).length - fallaron - inestables;
    return {
        detalle: `${pasaron} en verde` + (esperados > 0 ? ` (incluye ${esperados} fallos esperados por DEF-04/05)` : '') +
            (fallaron ? ` · ${fallaron} fallidas` : '') + (inestables ? ` · ${inestables} inestables` : ''),
        enlaces: [['Reporte de Playwright', 'playwright/index.html'], ['Resultados axe (JSON)', 'axe/']],
    };
};

const resumenLighthouse = (r) => {
    const paginas = [...r.texto.matchAll(/\[lighthouse\] (\w+): rendimiento (\d+) \| accesibilidad (\d+)/g)]
        .map((m) => `${m[1]} ${m[2]}/${m[3]}`);
    return {
        detalle: paginas.length ? `rendimiento/accesibilidad: ${paginas.join(' · ')}` : 'sin datos',
        enlaces: [['Resumen', 'lighthouse/resumen.md'], ['Inicio', 'lighthouse/inicio.html'], ['Tienda', 'lighthouse/tienda.html'], ['Login', 'lighthouse/login.html']],
    };
};

// ---------------------------------------------------------------- tablero
const escribirTablero = (etapas, total) => {
    const ok = etapas.every((e) => e.ok);
    const filas = etapas.map((e) => `
      <tr>
        <td>${e.titulo}</td>
        <td class="${e.ok ? 'ok' : 'mal'}">${e.ok ? '✔ OK' : '✘ FALLÓ'}</td>
        <td>${e.detalle}</td>
        <td>${seg(e.ms)}</td>
        <td>${e.enlaces.map(([t, h]) => `<a href="${h}">${t}</a>`).join(' · ')} · <a href="consola/${e.nombre}.txt">consola</a></td>
      </tr>`).join('');
    const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Kimju Hogar · Resultados de pruebas</title>
<style>
 body{font-family:system-ui,Segoe UI,Arial,sans-serif;margin:32px;color:#1f2937;background:#fdf2f8}
 h1{color:#9d174d;margin:0 0 4px} p{color:#6b7280;margin:0 0 20px}
 .estado{display:inline-block;padding:6px 14px;border-radius:999px;font-weight:700;color:#fff;background:${ok ? '#15803d' : '#b91c1c'}}
 table{border-collapse:collapse;width:100%;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px #0001}
 th,td{padding:10px 12px;border-bottom:1px solid #fce7f3;text-align:left;vertical-align:top;font-size:14px}
 th{background:#fce7f3;color:#831843} .ok{color:#15803d;font-weight:700} .mal{color:#b91c1c;font-weight:700}
 a{color:#be185d}
</style></head><body>
<h1>Kimju Hogar · Resultados de pruebas</h1>
<p>${new Date().toLocaleString('es-CO')} · duración total ${seg(total)} · modo ${RAPIDO ? 'rápido' : 'completo'} · entorno local aislado (MongoDB en memoria)</p>
<p><span class="estado">${ok ? 'TODAS LAS ETAPAS EN VERDE' : 'HAY ETAPAS FALLIDAS'}</span></p>
<table><thead><tr><th>Etapa</th><th>Estado</th><th>Resultado</th><th>Tiempo</th><th>Reportes</th></tr></thead><tbody>${filas}</tbody></table>
<p style="margin-top:20px">Documentación: <a href="../docs/Informe_ProyectoFinal_KimjuHogar.pdf">informe PDF</a> · <a href="../docs/plan-de-pruebas.md">plan de pruebas</a> · <a href="../docs/defectos.md">defectos</a></p>
</body></html>`;
    fs.writeFileSync(path.join(REPORTES, 'index.html'), html);
};

// ------------------------------------------------------------------ flujo
(async () => {
    const etapas = [];
    let reutilizados = false;

    try {
        // 1) Servidores (en segundo plano) + unitarias en paralelo.
        reutilizados = (await responde(API_HEALTH)) && (await responde(WEB));
        let apiProc = null;
        let compilacion = Promise.resolve();
        if (reutilizados) {
            log('Servidores de prueba ya activos: se reutilizan');
        } else {
            log('Arrancando API de pruebas (MongoDB en memoria) y compilando el frontend…');
            apiProc = servidor('api', process.execPath, ['scripts/test-server.js'], RAIZ);
            compilacion = correr('build-frontend', 'node scripts/build-frontend.js');
        }

        log('1/5 Pruebas unitarias (Jest + cobertura), en paralelo con el arranque');
        const unit = await correr('test-unit', 'npm --prefix backend run test:coverage --silent');
        etapas.push({ titulo: 'Unitarias (Jest)', ...unit, ...resumenJest(unit) });

        if (!reutilizados) {
            const build = await compilacion;
            if (!build.ok) throw new Error('La compilacion del frontend fallo (ver reports/consola/build-frontend.txt)');
            const vite = path.join(RAIZ, 'frontend', 'node_modules', 'vite', 'bin', 'vite.js');
            const webProc = servidor('web', process.execPath, [vite, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], path.join(RAIZ, 'frontend'));
            await Promise.all([esperar(API_HEALTH, 180, apiProc), esperar(WEB, 60, webProc)]);
            log(`Servidores listos en ${seg(Date.now() - t0)}`);
        }

        // 2) API: CRUD y DDT a la vez (el DDT solo hace logins).
        log('2/5 API REST con Newman (CRUD + negativos y DDT en paralelo)');
        const inicioApi = Date.now();
        const [crud, ddt] = await Promise.all([correr('test-api-crud', 'node scripts/run-newman.js crud'), correr('test-api-ddt', 'node scripts/run-newman.js ddt')]);
        const api = { nombre: 'test-api-crud', ok: crud.ok && ddt.ok, ms: Date.now() - inicioApi, texto: crud.texto + ddt.texto };
        etapas.push({ titulo: 'API REST (Postman + Newman)', ...api, ...resumenNewman(api) });

        // 3) Playwright: E2E + IA + accesibilidad en una sola corrida.
        const navegadores = ['chromium', segundoNavegador()].filter(Boolean);
        const proyectos = ['setup', ...navegadores, 'ia', 'a11y'].map((p) => `--project=${p}`).join(' ');
        log(`3/5 E2E + IA + accesibilidad con Playwright (${navegadores.join(' + ')})`);
        const e2e = await correr('test-e2e', `npx playwright test ${proyectos}`, { PW_REUSE: '1' });
        etapas.push({ titulo: `E2E + IA + axe (${navegadores.join(' + ')})`, ...e2e, ...resumenPlaywright(e2e) });

        // 4) Lighthouse.
        if (!RAPIDO) {
            log('4/5 Rendimiento con Lighthouse (3 páginas)');
            const lh = await correr('lighthouse', 'node scripts/lighthouse.js');
            etapas.push({ titulo: 'Rendimiento (Lighthouse)', ...lh, ...resumenLighthouse(lh) });
        }
    } catch (err) {
        console.error(`\n✘ ${err.message}`);
        etapas.push({ titulo: 'Preparación del entorno', nombre: 'build-frontend', ok: false, ms: 0, detalle: err.message, enlaces: [] });
    } finally {
        if (!reutilizados) apagarServidores();
    }

    // 5) Tablero.
    const total = Date.now() - t0;
    escribirTablero(etapas, total);
    log('5/5 Resumen');
    for (const e of etapas) console.log(`  ${e.ok ? '✔' : '✘'} ${e.titulo.padEnd(34)} ${seg(e.ms).padStart(8)}   ${e.detalle}`);
    console.log(`\n  Total: ${seg(total)}  ·  Tablero: ${path.join(REPORTES, 'index.html')}`);

    if (ABRIR) {
        const indice = path.join(REPORTES, 'index.html');
        try {
            if (ES_WINDOWS) execSync(`start "" "${indice}"`, { shell: 'cmd.exe' });
            else execSync(`${process.platform === 'darwin' ? 'open' : 'xdg-open'} "${indice}"`);
        } catch { /* sin navegador */ }
    }
    process.exit(etapas.every((e) => e.ok) ? 0 : 1);
})();
