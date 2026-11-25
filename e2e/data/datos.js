/**
 * Datos de prueba de las E2E. Coinciden con scripts/seed/seed.js.
 * Las claves se pueden sobrescribir con variables de entorno (en CI vienen de
 * GitHub Secrets); los valores por defecto son SOLO de prueba.
 */
const path = require('path');

const API = 'http://127.0.0.1:5000';

const USUARIOS = {
    cliente: {
        nombre: 'Cliente Prueba',
        email: 'cliente@kimju.test',
        clave: process.env.TEST_USER_PASSWORD || 'Cliente#Prueba2026',
    },
    admin: {
        nombre: 'Admin Kimju',
        email: 'admin@kimju.test',
        clave: process.env.TEST_ADMIN_PASSWORD || 'Admin#Prueba2026',
    },
};

const ESTADOS = {
    cliente: path.join(__dirname, '..', '.auth', 'cliente.json'),
    admin: path.join(__dirname, '..', '.auth', 'admin.json'),
};

const PRODUCTOS_VISIBLES = [
    'Taza Kawaii Gatito',
    'Set de Frascos Herméticos',
    'Lámpara Luna LED',
    'Cojín Nube Rosa',
    'Organizador de Escritorio Pastel',
    'Cesta Tejida Multiusos',
    'Dispensador de Jabón Osito',
];

const PRODUCTOS_OCULTOS = {
    agotado: 'Toalla Bordada Corazón',
    inactivo: 'Florero Descontinuado',
    otraTienda: 'Tenis Calzado de Otra Tienda',
};

/** Escenarios Data Driven del login invalido (todos deben mostrar el error). */
const LOGINS_INVALIDOS = [
    { caso: 'contraseña incorrecta', email: 'cliente@kimju.test', clave: 'NoEsLaClave#1', mensaje: 'Invalid Credentials' },
    { caso: 'correo no registrado', email: 'fantasma@kimju.test', clave: 'Cliente#Prueba2026', mensaje: 'Invalid Credentials' },
    { caso: 'correo en mayúsculas', email: 'CLIENTE@KIMJU.TEST', clave: 'Cliente#Prueba2026', mensaje: 'Invalid Credentials' },
];

module.exports = { API, USUARIOS, ESTADOS, PRODUCTOS_VISIBLES, PRODUCTOS_OCULTOS, LOGINS_INVALIDOS };
