/**
 * Ejecuta las colecciones de Postman con Newman.
 * Si existen TEST_ADMIN_PASSWORD / TEST_USER_PASSWORD (GitHub Secrets en CI),
 * se pasan como --env-var y reemplazan los valores de prueba del environment.
 *
 *   node scripts/run-newman.js crud
 *   node scripts/run-newman.js ddt
 */
const { spawnSync } = require('child_process');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const modo = process.argv[2] || 'crud';

const comunes = ['-e', 'postman/local.postman_environment.json', '--color', 'off'];
const secretos = [];
if (process.env.TEST_ADMIN_PASSWORD) secretos.push('--env-var', `adminPassword=${process.env.TEST_ADMIN_PASSWORD}`);
if (process.env.TEST_USER_PASSWORD) secretos.push('--env-var', `userPassword=${process.env.TEST_USER_PASSWORD}`);

const corridas = {
    crud: [
        'run', 'postman/kimju-hogar.postman_collection.json', ...comunes, ...secretos,
        '--reporters', 'cli,htmlextra,junit',
        '--reporter-htmlextra-export', 'reports/newman/kimju-api.html',
        '--reporter-htmlextra-title', 'Kimju Hogar - API REST',
        '--reporter-junit-export', 'reports/newman/kimju-api.xml',
    ],
    ddt: [
        'run', 'postman/kimju-hogar-ddt.postman_collection.json', ...comunes, ...secretos,
        '-d', process.env.TEST_ADMIN_PASSWORD ? 'postman/data/login-ddt.ci.csv' : 'postman/data/login-ddt.csv',
        '--reporters', 'cli,htmlextra',
        '--reporter-htmlextra-export', 'reports/newman/kimju-api-ddt.html',
        '--reporter-htmlextra-title', 'Kimju Hogar - Login DDT',
    ],
};

if (!corridas[modo]) {
    console.error(`Modo desconocido: ${modo} (usa crud o ddt)`);
    process.exit(2);
}

if (modo === 'ddt' && process.env.TEST_ADMIN_PASSWORD) {
    // El CSV de CI se arma en el momento con las claves de los Secrets, sin
    // escribirlas nunca en el repositorio.
    const fs = require('fs');
    const original = fs.readFileSync(path.join(RAIZ, 'postman/data/login-ddt.csv'), 'utf8');
    const ci = original
        .replace('Admin#Prueba2026', process.env.TEST_ADMIN_PASSWORD)
        .replace(/Cliente#Prueba2026/g, process.env.TEST_USER_PASSWORD || 'Cliente#Prueba2026');
    fs.writeFileSync(path.join(RAIZ, 'postman/data/login-ddt.ci.csv'), ci);
}

const bin = path.join(RAIZ, 'node_modules', 'newman', 'bin', 'newman.js');
const r = spawnSync(process.execPath, [bin, ...corridas[modo]], { cwd: RAIZ, stdio: 'inherit' });
process.exit(r.status === null ? 1 : r.status);
