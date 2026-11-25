/**
 * Genera las colecciones Postman v2.1 de Kimju Hogar:
 *   postman/kimju-hogar.postman_collection.json      (CRUD + negativos)
 *   postman/kimju-hogar-ddt.postman_collection.json  (Data Driven Testing)
 *
 * El resultado es un export normal de Postman: se puede importar en la app de
 * Postman y ejecutar con Newman. Este script solo existe para mantener la
 * coleccion legible y versionada (node scripts/postman/generar-coleccion.js).
 */
const fs = require('fs');
const path = require('path');

const OUT = path.resolve(__dirname, '..', '..', 'postman');
const SCHEMA_V21 = 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json';

// ---------------------------------------------------------------- utilidades
const lineas = (codigo) => codigo.trim().split('\n');
const test = (codigo) => ({ listen: 'test', script: { type: 'text/javascript', exec: lineas(codigo) } });
const pre = (codigo) => ({ listen: 'prerequest', script: { type: 'text/javascript', exec: lineas(codigo) } });

/**
 * @param {string} nombre
 * @param {object} o  { method, path, as: 'admin'|'user'|'none', body, tests, prerequest }
 */
const req = (nombre, o) => {
    const header = [{ key: 'X-Auth-As', value: o.as || 'admin', description: 'Lo consume el pre-request de la coleccion: admin | user | none' }];
    if (o.body !== undefined) header.push({ key: 'Content-Type', value: 'application/json' });
    const segmentos = o.path.replace(/^\//, '').split('/');
    const item = {
        name: nombre,
        event: [],
        request: {
            method: o.method,
            header,
            url: { raw: `{{baseUrl}}/${segmentos.join('/')}`, host: ['{{baseUrl}}'], path: segmentos },
        },
    };
    if (o.body !== undefined) {
        item.request.body = { mode: 'raw', raw: JSON.stringify(o.body, null, 2), options: { raw: { language: 'json' } } };
    }
    if (o.prerequest) item.event.push(pre(o.prerequest));
    if (o.tests) item.event.push(test(o.tests));
    return item;
};

const carpeta = (name, description, item) => ({ name, description, item });

// Bloques de aserciones reutilizables (se insertan como texto en cada request).
const comunes = (status) => `
pm.test("Codigo de estado ${status}", () => pm.response.to.have.status(${status}));
pm.test("Content-Type es application/json", () => pm.expect(pm.response.headers.get("Content-Type")).to.include("application/json"));
`;

// ------------------------------------------------------------- JSON Schemas
const SCHEMAS = {
    token: { type: 'object', required: ['token'], properties: { token: { type: 'string', minLength: 20 } } },
    producto: {
        type: 'object',
        required: ['_id', 'name', 'price', 'category', 'stock', 'type', 'image', 'variations', 'discount'],
        properties: {
            _id: { type: 'string', pattern: '^[0-9a-f]{24}$' },
            name: { type: 'string', minLength: 1 },
            price: { type: 'number', minimum: 0 },
            category: { type: 'string' },
            stock: { type: 'number', minimum: 0 },
            type: { type: 'string', enum: ['hogar'] },
            image: { type: 'string' },
            variations: { type: 'array', items: { type: 'string' } },
            discount: { type: 'number' },
        },
    },
    categoria: {
        type: 'object',
        required: ['_id', 'name', 'slug'],
        properties: { _id: { type: 'string' }, name: { type: 'string' }, slug: { type: 'string', pattern: '^[a-z0-9-áéíóúñ]+$' } },
    },
    orden: {
        type: 'object',
        required: ['_id', 'user', 'orderItems', 'shippingAddress', 'paymentMethod', 'totalPrice', 'isPaid', 'status'],
        properties: {
            _id: { type: 'string' },
            user: { type: 'string' },
            orderItems: {
                type: 'array', minItems: 1,
                items: { type: 'object', required: ['product', 'name', 'quantity', 'price'], properties: { quantity: { type: 'integer', minimum: 1 }, price: { type: 'number' } } },
            },
            shippingAddress: { type: 'object', required: ['address', 'city', 'country'] },
            paymentMethod: { type: 'string', enum: ['WOMPI', 'ADDI', 'SISTECREDITO', 'MANUAL'] },
            totalPrice: { type: 'number', minimum: 0 },
            isPaid: { type: 'boolean' },
            status: { type: 'string' },
        },
    },
    perfil: {
        type: 'object',
        required: ['_id', 'name', 'email', 'role'],
        properties: { name: { type: 'string' }, email: { type: 'string', format: 'email' }, role: { type: 'string', enum: ['user', 'admin'] } },
        not: { required: ['password'] },
    },
};
const schema = (nombre) => `const schema = ${JSON.stringify(SCHEMAS[nombre])};`;

// ------------------------------------------------------------ Autenticacion
const auth = carpeta('01 Autenticacion', 'Login de admin y cliente; los tokens quedan en el environment.', [
    req('Login administrador', {
        method: 'POST', path: 'auth/login', as: 'none',
        body: { email: '{{adminEmail}}', password: '{{adminPassword}}' },
        tests: `${comunes(200)}
${schema('token')}
pm.test("La respuesta cumple el contrato {token}", () => pm.response.to.have.jsonSchema(schema));
pm.test("El token es un JWT de 3 partes con rol admin", () => {
    const partes = pm.response.json().token.split(".");
    pm.expect(partes).to.have.lengthOf(3);
    const payload = JSON.parse(atob(partes[1]));
    pm.expect(payload.user.role).to.eql("admin");
});
pm.environment.set("adminToken", pm.response.json().token);`,
    }),
    req('Login cliente', {
        method: 'POST', path: 'auth/login', as: 'none',
        body: { email: '{{userEmail}}', password: '{{userPassword}}' },
        tests: `${comunes(200)}
pm.test("Devuelve un token de cliente (rol user)", () => {
    const payload = JSON.parse(atob(pm.response.json().token.split(".")[1]));
    pm.expect(payload.user.role).to.eql("user");
});
pm.environment.set("userToken", pm.response.json().token);`,
    }),
    req('Registro de cliente nuevo', {
        method: 'POST', path: 'auth/register', as: 'none',
        prerequest: `pm.variables.set("nuevoEmail", "cliente." + Date.now() + "@kimju.test");`,
        body: { name: 'Cliente Newman', email: '{{nuevoEmail}}', password: 'Clave#Segura1', phone: '3001234567' },
        tests: `${comunes(200)}
${schema('token')}
pm.test("El registro devuelve un token valido", () => pm.response.to.have.jsonSchema(schema));`,
    }),
    req('Perfil del cliente autenticado', {
        method: 'GET', path: 'users/profile', as: 'user',
        tests: `${comunes(200)}
${schema('perfil')}
pm.test("El perfil cumple el contrato y NO expone la contrasena", () => pm.response.to.have.jsonSchema(schema));
pm.test("El perfil corresponde al cliente que inicio sesion", () => pm.expect(pm.response.json().email).to.eql(pm.environment.get("userEmail")));`,
    }),
]);

// ---------------------------------------------------------------- Productos
const productos = carpeta('02 Productos (CRUD admin)', 'CRUD completo encadenado con {{productoId}}.', [
    req('Listar catalogo publico', {
        method: 'GET', path: 'products', as: 'none',
        tests: `${comunes(200)}
const lista = pm.response.json();
pm.test("Devuelve un arreglo con productos", () => pm.expect(lista).to.be.an("array").that.is.not.empty);
pm.test("Solo muestra productos de Kimju Hogar con stock", () => lista.forEach(p => { pm.expect(p.type).to.eql("hogar"); pm.expect(p.stock).to.be.above(0); }));
pm.test("No muestra el producto agotado ni el inactivo", () => {
    const nombres = lista.map(p => p.name);
    pm.expect(nombres).to.not.include("Toalla Bordada Corazón");
    pm.expect(nombres).to.not.include("Florero Descontinuado");
});
pm.test("El catalogo no se guarda en cache (Cache-Control: no-store)", () => pm.expect(pm.response.headers.get("Cache-Control")).to.eql("no-store"));
const taza = lista.find(p => p.name === "Taza Kawaii Gatito");
pm.environment.set("tazaId", taza._id);
pm.environment.set("tazaStock", taza.stock);`,
    }),
    req('Crear producto', {
        method: 'POST', path: 'products', as: 'admin',
        body: { name: 'Vela Aromática Newman', description: 'Creada por la suite de API', price: 22000, category: 'Decoración', stock: 7, variations: 'Lavanda, Vainilla', image: '/uploads/producto-3.svg' },
        tests: `${comunes(201)}
${schema('producto')}
const p = pm.response.json();
pm.test("El producto creado cumple el contrato", () => pm.response.to.have.jsonSchema(schema));
pm.test("Convierte las variaciones separadas por coma en un arreglo", () => pm.expect(p.variations).to.eql(["Lavanda", "Vainilla"]));
pm.test("Construye la URL absoluta de la imagen", () => pm.expect(p.image).to.match(/^http:\\/\\/127\\.0\\.0\\.1:5000\\/uploads\\//));
pm.environment.set("productoId", p._id);`,
    }),
    req('Consultar producto creado', {
        method: 'GET', path: 'products/{{productoId}}', as: 'none',
        tests: `${comunes(200)}
${schema('producto')}
pm.test("Cumple el contrato de producto", () => pm.response.to.have.jsonSchema(schema));
pm.test("Devuelve el mismo producto creado", () => {
    pm.expect(pm.response.json()._id).to.eql(pm.environment.get("productoId"));
    pm.expect(pm.response.json().price).to.eql(22000);
});`,
    }),
    req('Actualizar precio y stock', {
        method: 'PUT', path: 'products/{{productoId}}', as: 'admin',
        body: { price: 19900, stock: 4 },
        tests: `${comunes(200)}
const p = pm.response.json();
pm.test("Actualiza el precio", () => pm.expect(p.price).to.eql(19900));
pm.test("Actualiza el stock", () => pm.expect(p.stock).to.eql(4));
pm.test("Conserva el nombre que no se envio", () => pm.expect(p.name).to.eql("Vela Aromática Newman"));`,
    }),
    req('Productos similares', {
        method: 'GET', path: 'products/{{productoId}}/similar', as: 'none',
        tests: `${comunes(200)}
const lista = pm.response.json();
pm.test("Devuelve como maximo 4 sugerencias", () => pm.expect(lista.length).to.be.within(0, 4));
pm.test("No se sugiere a si mismo", () => pm.expect(lista.map(p => p._id)).to.not.include(pm.environment.get("productoId")));`,
    }),
    req('Eliminar producto', {
        method: 'DELETE', path: 'products/{{productoId}}', as: 'admin',
        tests: `${comunes(200)}
pm.test("Confirma la eliminacion", () => pm.expect(pm.response.json().message).to.eql("Product removed"));`,
    }),
    req('Consultar producto eliminado', {
        method: 'GET', path: 'products/{{productoId}}', as: 'none',
        tests: `${comunes(404)}
pm.test("Informa que el producto no existe", () => pm.expect(pm.response.json().msg).to.eql("Product not found"));`,
    }),
]);

// --------------------------------------------------------------- Categorias
const categorias = carpeta('03 Categorias (CRUD admin)', 'CRUD completo encadenado con {{categoriaId}}.', [
    req('Crear categoria', {
        method: 'POST', path: 'categories', as: 'admin',
        prerequest: `pm.variables.set("nombreCategoria", "Jardin Newman " + Date.now());`,
        body: { name: '{{nombreCategoria}}', description: 'Categoria de prueba', icon: 'Flower' },
        tests: `${comunes(201)}
${schema('categoria')}
const c = pm.response.json();
pm.test("La categoria cumple el contrato", () => pm.response.to.have.jsonSchema(schema));
pm.test("Genera el slug en minusculas y con guiones", () => pm.expect(c.slug).to.eql(c.name.toLowerCase().split(" ").join("-")));
pm.environment.set("categoriaId", c._id);
pm.environment.set("categoriaNombre", c.name);`,
    }),
    req('Listar categorias con productos', {
        method: 'GET', path: 'categories', as: 'none',
        tests: `${comunes(200)}
const lista = pm.response.json();
pm.test("Incluye las categorias sembradas con su conteo", () => {
    const cocina = lista.find(c => c.name === "Cocina");
    pm.expect(cocina).to.exist;
    pm.expect(cocina.productCount).to.be.at.least(2);
});
pm.test("Oculta la categoria nueva porque aun no tiene productos", () => pm.expect(lista.map(c => c.name)).to.not.include(pm.environment.get("categoriaNombre")));`,
    }),
    req('Renombrar categoria', {
        method: 'PUT', path: 'categories/{{categoriaId}}', as: 'admin',
        prerequest: `pm.variables.set("nuevoNombre", "Exterior Newman " + Date.now());`,
        body: { name: '{{nuevoNombre}}' },
        tests: `${comunes(200)}
const c = pm.response.json();
pm.test("Actualiza el nombre", () => pm.expect(c.name).to.match(/^Exterior Newman/));
pm.test("Regenera el slug a partir del nuevo nombre", () => pm.expect(c.slug).to.match(/^exterior-newman-/));`,
    }),
    req('Eliminar categoria', {
        method: 'DELETE', path: 'categories/{{categoriaId}}', as: 'admin',
        tests: `${comunes(200)}
pm.test("Indica que los productos pasan a General", () => pm.expect(pm.response.json().message).to.include("General"));`,
    }),
]);

// ------------------------------------------------------------------ Ordenes
const envio = { fullName: 'Cliente Prueba', email: 'cliente@kimju.test', phone: '3001234567', address: 'Calle 16 # 10-20', city: 'Valledupar', state: 'Cesar', country: 'Colombia' };
const ordenes = carpeta('04 Ordenes', 'Flujo de compra del cliente y gestion del admin, encadenado con {{ordenId}}.', [
    req('Crear orden como cliente', {
        method: 'POST', path: 'orders', as: 'user',
        body: {
            orderItems: [{ product: '{{tazaId}}', name: 'Taza Kawaii Gatito', quantity: 2, price: 25000 }],
            shippingAddress: envio, paymentMethod: 'wompi', itemsPrice: 50000, shippingPrice: 6000, taxPrice: 0,
        },
        tests: `${comunes(201)}
${schema('orden')}
const o = pm.response.json();
pm.test("La orden cumple el contrato", () => pm.response.to.have.jsonSchema(schema));
pm.test("Normaliza el medio de pago a WOMPI", () => pm.expect(o.paymentMethod).to.eql("WOMPI"));
pm.test("El servidor calcula el total (productos + envio)", () => pm.expect(o.totalPrice).to.eql(56000));
pm.test("La orden nace pendiente y sin pagar", () => { pm.expect(o.isPaid).to.be.false; pm.expect(o.status).to.eql("Pending"); });
pm.environment.set("ordenId", o._id);`,
    }),
    req('Mis ordenes', {
        method: 'GET', path: 'orders/myorders', as: 'user',
        tests: `${comunes(200)}
pm.test("Incluye la orden recien creada", () => pm.expect(pm.response.json().map(o => o._id)).to.include(pm.environment.get("ordenId")));`,
    }),
    req('Consultar orden propia', {
        method: 'GET', path: 'orders/{{ordenId}}', as: 'user',
        tests: `${comunes(200)}
pm.test("Devuelve la orden con el usuario poblado", () => {
    const o = pm.response.json();
    pm.expect(o._id).to.eql(pm.environment.get("ordenId"));
    pm.expect(o.user.email).to.eql(pm.environment.get("userEmail"));
});`,
    }),
    req('Registrar pago manual (admin)', {
        method: 'PUT', path: 'orders/{{ordenId}}/pay', as: 'admin',
        tests: `${comunes(200)}
const o = pm.response.json();
pm.test("La orden queda pagada y en proceso", () => { pm.expect(o.isPaid).to.be.true; pm.expect(o.status).to.eql("Processing"); });
pm.test("Registra el medio MANUAL", () => pm.expect(o.paymentMethod).to.eql("MANUAL"));`,
    }),
    req('Stock descontado tras el pago', {
        method: 'GET', path: 'products/{{tazaId}}', as: 'none',
        tests: `${comunes(200)}
pm.test("El stock de la taza bajo en 2 unidades", () => pm.expect(pm.response.json().stock).to.eql(Number(pm.environment.get("tazaStock")) - 2));`,
    }),
    req('Marcar orden entregada (admin)', {
        method: 'PUT', path: 'orders/{{ordenId}}/status', as: 'admin',
        body: { status: 'Delivered' },
        tests: `${comunes(200)}
pm.test("Marca la orden como entregada con fecha", () => {
    const o = pm.response.json();
    pm.expect(o.isDelivered).to.be.true;
    pm.expect(o.deliveredAt).to.be.a("string");
});`,
    }),
]);

// ---------------------------------------------------------------- Negativos
const negativos = carpeta('05 Negativos', 'Escenarios de error: 400, 401, 403, 404, 409 y 410. Un 5xx ante entrada invalida es un defecto.', [
    req('400 - Orden sin productos', {
        method: 'POST', path: 'orders', as: 'user',
        body: { orderItems: [], shippingAddress: envio, paymentMethod: 'WOMPI' },
        tests: `${comunes(400)}
pm.test("Explica que la orden no tiene productos", () => pm.expect(pm.response.json().message).to.eql("La orden no tiene productos"));`,
    }),
    req('400 - Medio de pago inexistente', {
        method: 'POST', path: 'orders', as: 'user',
        body: { orderItems: [{ product: '{{tazaId}}', name: 'Taza', quantity: 1, price: 25000 }], shippingAddress: envio, paymentMethod: 'PAYPAL', itemsPrice: 25000 },
        tests: `${comunes(400)}
pm.test("Lista los medios de pago validos", () => pm.expect(pm.response.json().message).to.include("WOMPI"));`,
    }),
    req('400 - Registro sin contrasena (DEF-02)', {
        method: 'POST', path: 'auth/register', as: 'none',
        body: { name: 'Sin Clave', email: 'sin.clave@kimju.test' },
        tests: `${comunes(400)}
pm.test("Rechaza el registro sin contrasena con un mensaje claro", () => pm.expect(pm.response.json().msg).to.be.a("string"));`,
    }),
    req('400 - Login sin contrasena (DEF-03)', {
        method: 'POST', path: 'auth/login', as: 'none',
        body: { email: '{{userEmail}}' },
        tests: `${comunes(400)}
pm.test("Rechaza el login incompleto con un mensaje claro", () => pm.expect(pm.response.json().msg).to.be.a("string"));`,
    }),
    req('400 - Categoria duplicada', {
        method: 'POST', path: 'categories', as: 'admin',
        body: { name: 'Cocina' },
        tests: `${comunes(400)}
pm.test("Informa que la categoria ya existe", () => pm.expect(pm.response.json().message).to.eql("La categoría ya existe."));`,
    }),
    req('401 - Perfil sin token', {
        method: 'GET', path: 'users/profile', as: 'none',
        tests: `${comunes(401)}
pm.test("Indica que falta el token", () => pm.expect(pm.response.json().msg).to.eql("No token, authorization denied"));`,
    }),
    req('401 - Token alterado', {
        method: 'GET', path: 'orders/myorders', as: 'none',
        prerequest: `pm.request.headers.upsert({ key: "x-auth-token", value: pm.environment.get("userToken") + "x" });`,
        tests: `${comunes(401)}
pm.test("Rechaza el token manipulado", () => pm.expect(pm.response.json().msg).to.eql("Token is not valid"));`,
    }),
    req('403 - Cliente lista todas las ordenes', {
        method: 'GET', path: 'orders', as: 'user',
        tests: `${comunes(403)}
pm.test("Solo un admin puede ver todas las ordenes", () => pm.expect(pm.response.json().msg).to.eql("Not authorized as an admin"));`,
    }),
    req('403 - Cliente crea un producto (DEF-01)', {
        method: 'POST', path: 'products', as: 'user',
        body: { name: 'Producto Pirata', price: 1, category: 'Cocina', stock: 1 },
        tests: `${comunes(403)}
pm.test("Un cliente no puede modificar el catalogo", () => pm.expect(pm.response.json().msg).to.eql("Not authorized as an admin"));`,
    }),
    req('403 - Cliente borra una categoria (DEF-01)', {
        method: 'DELETE', path: 'categories/{{categoriaId}}', as: 'user',
        tests: `${comunes(403)}`,
    }),
    req('404 - Producto inexistente', {
        method: 'GET', path: 'products/000000000000000000000000', as: 'none',
        tests: `${comunes(404)}
pm.test("Informa que el producto no existe", () => pm.expect(pm.response.json().msg).to.eql("Product not found"));`,
    }),
    req('404 - Orden inexistente', {
        method: 'GET', path: 'orders/000000000000000000000000', as: 'user',
        tests: `${comunes(404)}
pm.test("Informa que la orden no existe", () => pm.expect(pm.response.json().msg).to.eql("Orden no encontrada"));`,
    }),
    req('409 - Comprar mas unidades que el stock', {
        method: 'POST', path: 'orders', as: 'user',
        body: { orderItems: [{ product: '{{tazaId}}', name: 'Taza Kawaii Gatito', quantity: 999, price: 25000 }], shippingAddress: envio, paymentMethod: 'WOMPI', itemsPrice: 24975000 },
        tests: `${comunes(409)}
const r = pm.response.json();
pm.test("Explica cuantas unidades quedan", () => pm.expect(r.message).to.match(/Sin stock suficiente para: Taza Kawaii Gatito: quedan \\d+/));
pm.test("Detalla el producto no disponible", () => pm.expect(r.unavailable[0].product).to.eql(pm.environment.get("tazaId")));`,
    }),
    req('410 - Newsletter retirado', {
        method: 'POST', path: 'newsletter', as: 'none',
        body: { email: 'alguien@kimju.test' },
        tests: `${comunes(410)}`,
    }),
]);

// -------------------------------------------------------------- Coleccion
const PRE_COLECCION = `
// Autenticacion automatica: cada request declara X-Auth-As (admin | user | none)
// y aqui se reemplaza por el x-auth-token correspondiente.
const rol = (pm.request.headers.get("X-Auth-As") || "admin").toLowerCase();
pm.request.headers.remove("X-Auth-As");
const tokens = { admin: pm.environment.get("adminToken"), user: pm.environment.get("userToken") };
if (tokens[rol] && !pm.request.headers.has("x-auth-token")) {
    pm.request.headers.upsert({ key: "x-auth-token", value: tokens[rol] });
}`;

const TEST_COLECCION = `
// Umbrales de rendimiento del plan de pruebas: consultas < 500 ms, escrituras < 1000 ms.
const limite = pm.request.method === "GET" ? 500 : 1000;
pm.test("[Rendimiento] " + pm.request.method + " responde en menos de " + limite + " ms", () => {
    pm.expect(pm.response.responseTime).to.be.below(limite);
});
pm.test("[Robustez] La API no responde 5xx", () => pm.expect(pm.response.code).to.be.below(500));`;

const coleccion = {
    info: {
        name: 'Kimju Hogar - API REST',
        description: 'Pruebas de la API de Kimju Hogar contra el servidor de PRUEBAS local (MongoDB en memoria). Nunca apuntar a produccion.',
        schema: SCHEMA_V21,
    },
    event: [pre(PRE_COLECCION), test(TEST_COLECCION)],
    item: [auth, productos, categorias, ordenes, negativos],
};

const ddt = {
    info: {
        name: 'Kimju Hogar - Login DDT',
        description: 'Data Driven Testing del login: cada fila de postman/data/login-ddt.csv es una iteracion.',
        schema: SCHEMA_V21,
    },
    event: [test(TEST_COLECCION)],
    item: [
        req('Login con datos de {{caso}}', {
            method: 'POST', path: 'auth/login', as: 'none',
            body: { email: '{{email}}', password: '{{password}}' },
            tests: `
const esperado = Number(pm.iterationData.get("expectedStatus"));
const caso = pm.iterationData.get("caso");
pm.test(caso + ": responde " + esperado, () => pm.response.to.have.status(esperado));
pm.test(caso + ": Content-Type JSON", () => pm.expect(pm.response.headers.get("Content-Type")).to.include("application/json"));
if (esperado === 200) {
    pm.test(caso + ": entrega token con el rol " + pm.iterationData.get("expectedRole"), () => {
        const payload = JSON.parse(atob(pm.response.json().token.split(".")[1]));
        pm.expect(payload.user.role).to.eql(pm.iterationData.get("expectedRole"));
    });
} else {
    pm.test(caso + ": no entrega token y responde '" + pm.iterationData.get("expectedMsg") + "'", () => {
        pm.expect(pm.response.json()).to.not.have.property("token");
        pm.expect(pm.response.json().msg).to.eql(pm.iterationData.get("expectedMsg"));
    });
}`,
        }),
    ],
};

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'kimju-hogar.postman_collection.json'), JSON.stringify(coleccion, null, 2));
fs.writeFileSync(path.join(OUT, 'kimju-hogar-ddt.postman_collection.json'), JSON.stringify(ddt, null, 2));
const total = coleccion.item.reduce((n, c) => n + c.item.length, 0);
console.log(`Colecciones generadas en ${OUT} (${total} requests + 1 DDT).`);
