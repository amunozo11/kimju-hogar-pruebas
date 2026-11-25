/**
 * Compila el frontend apuntando SIEMPRE a la API de pruebas local.
 * Asi el bundle que prueban Playwright y Lighthouse nunca habla con
 * api.kimjuhogar.com, aunque exista un .env de produccion en frontend/.
 */
const { execSync } = require('child_process');
const path = require('path');

const API = process.env.TEST_API_URL || 'http://127.0.0.1:5000/api';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(API)) {
    console.error(`[build-frontend] TEST_API_URL no es local (${API}). Se aborta.`);
    process.exit(1);
}

execSync('npm run build', {
    cwd: path.resolve(__dirname, '..', 'frontend'),
    stdio: 'inherit',
    // Las variables del proceso tienen prioridad sobre los archivos .env de Vite.
    env: { ...process.env, VITE_API_URL: API, NODE_ENV: 'production' },
});
console.log(`[build-frontend] Frontend compilado contra ${API}`);
