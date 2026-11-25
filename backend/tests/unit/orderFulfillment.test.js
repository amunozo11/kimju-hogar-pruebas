/**
 * Modulo: utils/orderFulfillment.js
 * Confirmacion de pago de una orden: marca pagada, descuenta stock (global y
 * por variacion), notifica por correo, reporta al Panel y avisa por WhatsApp.
 *
 * Todas las dependencias externas se aislan con jest.mock: modelos de Mongoose
 * (repositorio), servicio de correo, Panel de Contabilidad y WhatsApp.
 */
jest.mock('../../models/Product', () => ({ findById: jest.fn() }));
jest.mock('../../models/User', () => ({ findById: jest.fn() }));
jest.mock('../../utils/emailService', () => ({
    sendOrderEmail: jest.fn(),
    sendAdminNewOrderEmail: jest.fn(),
}));
jest.mock('../../services/panelSync', () => ({ syncSaleToPanel: jest.fn() }));
jest.mock('../../services/whatsappNotifier', () => ({ notifyNewOrder: jest.fn() }));

const Product = require('../../models/Product');
const User = require('../../models/User');
const { sendOrderEmail, sendAdminNewOrderEmail } = require('../../utils/emailService');
const { syncSaleToPanel } = require('../../services/panelSync');
const { notifyNewOrder } = require('../../services/whatsappNotifier');
const { markOrderAsPaid, decreaseStock } = require('../../utils/orderFulfillment');

const crearProducto = (datos) => ({ save: jest.fn().mockResolvedValue(true), sizes: [], colors: [], ...datos });

const crearOrden = (datos = {}) => ({
    _id: 'orden-1',
    user: 'usuario-1',
    isPaid: false,
    paymentMethod: 'WOMPI',
    store: 'Kimju Hogar',
    shippingAddress: { email: 'cliente@kimju.test', fullName: 'Cliente Prueba' },
    orderItems: [{ product: 'p1', quantity: 2, price: 25000 }],
    save: jest.fn().mockResolvedValue(true),
    ...datos,
});

describe('utils/orderFulfillment', () => {
    let consoleSpies;

    beforeEach(() => {
        jest.clearAllMocks();
        User.findById.mockResolvedValue({ email: 'cliente@kimju.test', name: 'Cliente Prueba' });
        // Silencia la consola sin perder la posibilidad de verificarla.
        consoleSpies = ['log', 'warn', 'error'].map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
    });

    afterEach(() => {
        consoleSpies.forEach((s) => s.mockRestore());
    });

    describe('decreaseStock()', () => {
        it('descuenta el stock global y el de la talla elegida', async () => {
            // Arrange
            const producto = crearProducto({ stock: 10, sizes: [{ size: 'M', stock: 4 }] });
            Product.findById.mockResolvedValue(producto);

            // Act
            await decreaseStock([{ product: 'p1', quantity: 3, selectedVariation: 'M' }]);

            // Assert
            expect(producto.stock).toBe(7);
            expect(producto.sizes[0].stock).toBe(1);
            expect(producto.save).toHaveBeenCalledTimes(1);
        });

        it('nunca deja el stock en negativo cuando se pide mas de lo disponible (caso limite)', async () => {
            // Arrange
            const producto = crearProducto({ stock: 2, colors: [{ color: 'Rosa', stock: 1 }] });
            Product.findById.mockResolvedValue(producto);

            // Act
            await decreaseStock([{ product: 'p1', quantity: 5, selectedVariation: 'Rosa' }]);

            // Assert
            expect(producto.stock).toBe(0);
            expect(producto.colors[0].stock).toBe(0);
        });

        it('ignora productos que ya no existen sin lanzar error (negativo)', async () => {
            // Arrange
            Product.findById.mockResolvedValue(null);

            // Act
            const ejecucion = decreaseStock([{ product: 'borrado', quantity: 1 }]);

            // Assert
            await expect(ejecucion).resolves.toBeUndefined();
        });
    });

    describe('markOrderAsPaid()', () => {
        it('marca la orden pagada, descuenta stock y dispara correo, Panel y WhatsApp', async () => {
            // Arrange
            const orden = crearOrden();
            Product.findById.mockResolvedValue(crearProducto({ stock: 12 }));

            // Act
            const resultado = await markOrderAsPaid(orden, { method: 'addi', transactionId: 'TX-99' });

            // Assert
            expect(resultado.isPaid).toBe(true);
            expect(resultado.status).toBe('Processing');
            expect(resultado.paymentMethod).toBe('ADDI');
            expect(resultado.paymentResult).toMatchObject({ id: 'TX-99', status: 'APPROVED' });
            expect(sendOrderEmail).toHaveBeenCalledWith(orden, { email: 'cliente@kimju.test', name: 'Cliente Prueba' });
            expect(sendAdminNewOrderEmail).toHaveBeenCalledTimes(1);
            expect(syncSaleToPanel).toHaveBeenCalledWith(orden, expect.objectContaining({ customerEmail: 'cliente@kimju.test' }));
            expect(notifyNewOrder).toHaveBeenCalledWith(orden, { store: 'Kimju Hogar' });
        });

        it('es idempotente: una orden ya pagada no se reprocesa (caso limite)', async () => {
            // Arrange
            const orden = crearOrden({ isPaid: true });

            // Act
            await markOrderAsPaid(orden, { method: 'WOMPI' });

            // Assert
            expect(orden.save).not.toHaveBeenCalled();
            expect(Product.findById).not.toHaveBeenCalled();
            expect(syncSaleToPanel).not.toHaveBeenCalled();
        });

        it('confirma la venta aunque el correo falle y deja el error en consola (negativo)', async () => {
            // Arrange
            const orden = crearOrden();
            Product.findById.mockResolvedValue(crearProducto({ stock: 5 }));
            sendOrderEmail.mockRejectedValueOnce(new Error('535 Invalid login'));

            // Act
            const resultado = await markOrderAsPaid(orden, { method: 'WOMPI', transactionId: 'TX-1' });

            // Assert
            expect(resultado.isPaid).toBe(true);
            expect(syncSaleToPanel).toHaveBeenCalledTimes(1);
            expect(console.error).toHaveBeenCalledWith(expect.stringContaining('contrasena de aplicacion'));
        });

        it('lanza un error claro cuando no recibe orden (negativo)', async () => {
            // Arrange
            const ordenInexistente = null;

            // Act
            const ejecucion = markOrderAsPaid(ordenInexistente, {});

            // Assert
            await expect(ejecucion).rejects.toThrow('Orden no encontrada');
        });

        it('usa el correo del envio cuando el usuario fue eliminado', async () => {
            // Arrange
            User.findById.mockResolvedValue(null);
            const orden = crearOrden({ orderItems: [] });

            // Act
            await markOrderAsPaid(orden, { method: 'MANUAL' });

            // Assert
            expect(sendOrderEmail).toHaveBeenCalledWith(orden, { email: 'cliente@kimju.test', name: 'Cliente Prueba' });
        });
    });
});
