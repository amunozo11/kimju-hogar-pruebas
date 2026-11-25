/**
 * Servidor de PRUEBAS de Kimju Hogar.
 *
 * Levanta el backend real (backend/index.js) contra una MongoDB EN MEMORIA con
 * datos semilla, y blinda todo lo que podria tocar produccion:
 *
 *   1. MONGO_URI siempre apunta a 127.0.0.1 (mongodb-memory-server). Si por
 *      cualquier motivo no fuera local, el proceso se detiene.
 *   2. Las variables que conectan con servicios reales (Panel de Contabilidad,
 *      Gmail, WhatsApp, Wompi, Addi, Sistecredito, Google) se fijan VACIAS antes
 *      de cargar el backend. dotenv nunca sobrescribe una variable ya definida,
 *      asi que un .env olvidado no puede colarse.
 *   3. nodemailer se reemplaza por un transporte falso: ningun correo sale.
 *   4. axios (el del backend) rechaza cualquier peticion a un host que no sea
 *      127.0.0.1 / localhost.
 *
 * Rutas solo de pruebas (no existen en la app real):
 *   GET  /__test__/health  -> { ok: true }
 *   POST /__test__/reset   -> borra la base y vuelve a sembrar
 *   GET  /__test__/emails  -> correos "enviados" (capturados en memoria)
 */

const path = require('path');
const { MongoMemoryServer } = require('mongodb-memory-server');

const BACKEND_DIR = path.resolve(__dirname, '..', 'backend');
const fromBackend = (mod) => require(require.resolve(mod, { paths: [BACKEND_DIR] }));

const PORT = Number(process.env.PORT || 5000);
const MONGO_PORT = Number(process.env.TEST_MONGO_PORT || 27018);

// Variables que, si tuvieran un valor real, harian que el backend hablara con
// servicios de produccion. Se fuerzan vacias.
const NEUTRALIZAR = [
    'PANEL_API_URL', 'SYNC_SECRET',
    'EMAIL_USER', 'EMAIL_PASS', 'ADMIN_EMAIL',
    'WHATSAPP_TO', 'CALLMEBOT_APIKEY', 'META_PHONE_NUMBER_ID', 'META_TOKEN', 'META_TEMPLATE_NAME',
    'WOMPI_PUBLIC_KEY', 'WOMPI_INTEGRITY_SECRET', 'WOMPI_EVENTS_SECRET',
    'ADDI_CLIENT_ID', 'ADDI_CLIENT_SECRET', 'ADDI_WEBHOOK_SECRET',
    'SISTECREDITO_API_KEY', 'SISTECREDITO_CLIENT_ID', 'SISTECREDITO_CLIENT_SECRET', 'SISTECREDITO_WEBHOOK_SECRET',
    'GOOGLE_CLIENT_ID',
];

const emailsCapturados = [];

const prepararEntorno = (mongoUri) => {
    const url = new URL(mongoUri);
    if (!['127.0.0.1', 'localhost'].includes(url.hostname)) {
        console.error(`[test-server] MONGO_URI no es local (${url.hostname}). Se aborta para proteger produccion.`);
        process.exit(1);
    }

    for (const nombre of NEUTRALIZAR) process.env[nombre] = '';

    Object.assign(process.env, {
        NODE_ENV: 'test',
        PORT: String(PORT),
        MONGO_URI: mongoUri,
        JWT_SECRET: process.env.TEST_JWT_SECRET || 'jwt-secreto-solo-para-pruebas-locales',
        PRODUCT_TYPE: 'hogar',
        STORE_NAME: 'Kimju Hogar (PRUEBAS)',
        FRONTEND_URL: 'http://127.0.0.1:4173',
        API_URL: `http://127.0.0.1:${PORT}`,
        BASE_URL: 'http://127.0.0.1:4173',
        IMAGE_BASE_URL: `http://127.0.0.1:${PORT}`,
        UPLOAD_PATH: path.join(__dirname, 'seed', 'uploads'),
        WHATSAPP_PROVIDER: 'none',
        ADDI_ENABLED: 'false',
        SISTECREDITO_ENABLED: 'false',
        PAYMENTS_SIMULATOR: 'false',
    });
};

const blindarSalidas = () => {
    // Correo falso: se guarda en memoria en vez de enviarse.
    const nodemailer = fromBackend('nodemailer');
    nodemailer.createTransport = () => ({
        sendMail: async (msg) => {
            emailsCapturados.push({ to: msg.to, subject: msg.subject, at: new Date().toISOString() });
            return { messageId: `prueba-${emailsCapturados.length}` };
        },
        verify: async () => true,
    });

    // Ninguna peticion HTTP saliente a hosts externos.
    const axios = fromBackend('axios');
    axios.interceptors.request.use((config) => {
        const destino = new URL(config.url, config.baseURL || 'http://127.0.0.1');
        if (!['127.0.0.1', 'localhost'].includes(destino.hostname)) {
            return Promise.reject(new Error(`[test-server] Peticion externa bloqueada: ${destino.hostname}`));
        }
        return config;
    });
};

async function main() {
    const mongod = await MongoMemoryServer.create({
        instance: { ip: '127.0.0.1', port: MONGO_PORT, dbName: 'kimju_pruebas' },
    });
    const mongoUri = mongod.getUri('kimju_pruebas');

    prepararEntorno(mongoUri);
    blindarSalidas();

    const app = require(path.join(BACKEND_DIR, 'index.js'));
    const { connectDB } = require(path.join(BACKEND_DIR, 'config', 'db.js'));
    const { sembrar } = require('./seed/seed');

    await connectDB();
    await sembrar();

    app.get('/__test__/health', (req, res) => res.json({ ok: true }));
    app.post('/__test__/reset', async (req, res) => {
        await sembrar();
        emailsCapturados.length = 0;
        res.json({ ok: true });
    });
    app.get('/__test__/emails', (req, res) => res.json(emailsCapturados));

    const server = app.listen(PORT, '127.0.0.1', () => {
        console.log(`[test-server] API de pruebas en http://127.0.0.1:${PORT}/api (MongoDB en memoria ${mongoUri})`);
    });

    const apagar = async () => {
        server.close();
        await fromBackend('mongoose').disconnect();
        await mongod.stop();
        process.exit(0);
    };
    process.on('SIGINT', apagar);
    process.on('SIGTERM', apagar);
}

main().catch((err) => {
    console.error('[test-server] No se pudo arrancar:', err);
    process.exit(1);
});
