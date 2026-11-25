/**
 * Datos semilla de PRUEBA. Todo es ficticio: correos @kimju.test (dominio
 * reservado que nunca entrega correo real), productos inventados y claves de
 * prueba que se pueden sobrescribir con variables de entorno.
 */
const path = require('path');

const BACKEND_DIR = path.resolve(__dirname, '..', '..', 'backend');
const bcrypt = require(require.resolve('bcryptjs', { paths: [BACKEND_DIR] }));
const mongoose = require(require.resolve('mongoose', { paths: [BACKEND_DIR] }));
const User = require(path.join(BACKEND_DIR, 'models', 'User'));
const Product = require(path.join(BACKEND_DIR, 'models', 'Product'));
const Category = require(path.join(BACKEND_DIR, 'models', 'Category'));
const Order = require(path.join(BACKEND_DIR, 'models', 'Order'));

const USUARIOS = {
    admin: {
        name: 'Admin Kimju',
        email: 'admin@kimju.test',
        password: process.env.TEST_ADMIN_PASSWORD || 'Admin#Prueba2026',
        role: 'admin',
    },
    cliente: {
        name: 'Cliente Prueba',
        email: 'cliente@kimju.test',
        password: process.env.TEST_USER_PASSWORD || 'Cliente#Prueba2026',
        role: 'user',
    },
};

const CATEGORIAS = [
    { name: 'Cocina', slug: 'cocina', icon: 'Utensils' },
    { name: 'Decoración', slug: 'decoracion', icon: 'Sparkles' },
    { name: 'Organización', slug: 'organizacion', icon: 'Box' },
    { name: 'Baño', slug: 'bano', icon: 'Bath' },
];

const img = (n) => `/uploads/producto-${n}.svg`;

const PRODUCTOS = [
    { sku: 'KH-T-001', name: 'Taza Kawaii Gatito', category: 'Cocina', publicPrice: 25000, stock: 12, image: img(1), description: 'Taza de cerámica de 350 ml con orejitas de gato.', isFeatured: true },
    { sku: 'KH-T-002', name: 'Set de Frascos Herméticos', category: 'Cocina', publicPrice: 48000, stock: 8, discount: 10, image: img(2), description: 'Tres frascos de vidrio con tapa de bambú.' },
    { sku: 'KH-T-003', name: 'Lámpara Luna LED', category: 'Decoración', publicPrice: 65000, stock: 5, image: img(3), description: 'Lámpara recargable con luz cálida.', variations: ['Blanca', 'Rosa'], isFeatured: true },
    { sku: 'KH-T-004', name: 'Cojín Nube Rosa', category: 'Decoración', publicPrice: 39000, stock: 20, image: img(4), description: 'Cojín en forma de nube, relleno hipoalergénico.' },
    { sku: 'KH-T-005', name: 'Organizador de Escritorio Pastel', category: 'Organización', publicPrice: 32000, stock: 3, image: img(5), description: 'Organizador con cuatro compartimentos.' },
    { sku: 'KH-T-006', name: 'Cesta Tejida Multiusos', category: 'Organización', publicPrice: 45000, stock: 15, image: img(6), description: 'Cesta de algodón tejida a mano.' },
    { sku: 'KH-T-007', name: 'Dispensador de Jabón Osito', category: 'Baño', publicPrice: 28000, stock: 10, image: img(7), description: 'Dispensador de 300 ml con forma de osito.' },
    // Casos que la tienda NO debe mostrar:
    { sku: 'KH-T-008', name: 'Toalla Bordada Corazón', category: 'Baño', publicPrice: 35000, stock: 0, image: img(8), description: 'Agotada: no debe aparecer en el catálogo.' },
    { sku: 'KH-T-009', name: 'Florero Descontinuado', category: 'Decoración', publicPrice: 30000, stock: 4, status: 'inactive', image: img(1), description: 'Inactivo: no debe aparecer.' },
    { sku: 'KC-T-001', name: 'Tenis Calzado de Otra Tienda', category: 'Calzado', type: 'calzado', publicPrice: 120000, stock: 9, image: img(2), description: 'Pertenece a Kimju Calzado.' },
];

async function sembrar() {
    if (mongoose.connection.readyState !== 1) {
        throw new Error('La semilla requiere una conexion abierta a la base de pruebas.');
    }
    const host = mongoose.connection.host;
    if (!['127.0.0.1', 'localhost'].includes(host)) {
        throw new Error(`Semilla abortada: la base no es local (${host}).`);
    }

    await Promise.all([User.deleteMany({}), Product.deleteMany({}), Category.deleteMany({}), Order.deleteMany({})]);

    const salt = await bcrypt.genSalt(10);
    for (const u of Object.values(USUARIOS)) {
        await User.create({ ...u, password: await bcrypt.hash(u.password, salt) });
    }
    await Category.insertMany(CATEGORIAS);
    await Product.insertMany(PRODUCTOS.map((p) => ({ type: 'hogar', status: 'active', ...p })));
}

module.exports = { sembrar, USUARIOS, PRODUCTOS, CATEGORIAS };
