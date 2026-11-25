/**
 * Modulo: services/panelSync.js
 * Envio de ventas pagadas al Panel de Contabilidad.
 *
 * axios se reemplaza por un mock: la prueba NUNCA hace una peticion real al
 * Panel. Product (repositorio) tambien es un stub.
 */
jest.mock('axios', () => ({ post: jest.fn() }));
jest.mock('../../models/Product', () => ({ findById: jest.fn() }));

const axios = require('axios');
const Product = require('../../models/Product');
const { syncSaleToPanel, storeName } = require('../../services/panelSync');

const ordenPagada = (datos = {}) => ({
    _id: { toString: () => 'orden-123' },
    paymentMethod: 'SISTECREDITO',
    totalPrice: 90000,
    store: 'Kimju Hogar',
    paymentResult: { id: 'TX-55' },
    shippingAddress: { fullName: 'Cliente Prueba', email: 'cliente@kimju.test' },
    orderItems: [{ product: 'p1', name: 'Lámpara Luna LED', quantity: 1, price: 65000, selectedVariation: 'Rosa' }],
    syncedToPanel: false,
    save: jest.fn().mockResolvedValue(true),
    ...datos,
});

describe('services/panelSync - syncSaleToPanel()', () => {
    const ENV_ORIGINAL = { ...process.env };

    beforeEach(() => {
        jest.clearAllMocks();
        process.env.PANEL_API_URL = 'http://panel.invalido.test/';
        process.env.SYNC_SECRET = 'secreto-de-prueba';
        jest.spyOn(console, 'log').mockImplementation(() => {});
        jest.spyOn(console, 'warn').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        process.env = { ...ENV_ORIGINAL };
        jest.restoreAllMocks();
    });

    it('envia la venta con la etiqueta contable correcta y la marca como sincronizada', async () => {
        // Arrange
        Product.findById.mockResolvedValue({ sku: 'KH-T-003', colors: [{ color: 'Rosa' }], sizes: [] });
        axios.post.mockResolvedValue({ status: 201 });
        const orden = ordenPagada();

        // Act
        const ok = await syncSaleToPanel(orden, { customerName: 'Ana', customerEmail: 'ana@kimju.test' });

        // Assert
        expect(ok).toBe(true);
        expect(axios.post).toHaveBeenCalledWith(
            'http://panel.invalido.test/api/sync/sales',
            expect.objectContaining({
                orderId: 'orden-123',
                paymentMethod: 'Sistecrédito',
                origin: 'Kimju Hogar',
                products: [{ sku: 'KH-T-003', quantity: 1, price: 65000, selectedColor: 'Rosa' }],
            }),
            expect.objectContaining({ headers: { 'x-sync-secret': 'secreto-de-prueba' } })
        );
        expect(orden.syncedToPanel).toBe(true);
        expect(orden.save).toHaveBeenCalled();
    });

    it('envia la variacion como talla cuando el producto la tiene en sizes', async () => {
        // Arrange
        Product.findById.mockResolvedValue({ sku: 'KC-1', colors: [], sizes: [{ size: '38' }] });
        axios.post.mockResolvedValue({});
        const orden = ordenPagada({ orderItems: [{ product: 'p2', name: 'Tenis', quantity: 1, price: 1, selectedVariation: '38' }] });

        // Act
        await syncSaleToPanel(orden);

        // Assert
        const payload = axios.post.mock.calls[0][1];
        expect(payload.products[0]).toEqual({ sku: 'KC-1', quantity: 1, price: 1, selectedSize: '38' });
    });

    it('no llama al Panel si falta PANEL_API_URL o SYNC_SECRET (negativo)', async () => {
        // Arrange
        process.env.PANEL_API_URL = '';

        // Act
        const ok = await syncSaleToPanel(ordenPagada());

        // Assert
        expect(ok).toBe(false);
        expect(axios.post).not.toHaveBeenCalled();
    });

    it('omite las ordenes simuladas para que nunca lleguen a contabilidad (caso limite)', async () => {
        // Arrange
        const orden = ordenPagada({ creditApplication: { simulated: true } });

        // Act
        const ok = await syncSaleToPanel(orden);

        // Assert
        expect(ok).toBe(false);
        expect(axios.post).not.toHaveBeenCalled();
    });

    it('no reenvia una orden que ya estaba sincronizada (caso limite)', async () => {
        // Arrange
        const orden = ordenPagada({ syncedToPanel: true });

        // Act
        const ok = await syncSaleToPanel(orden);

        // Assert
        expect(ok).toBe(true);
        expect(axios.post).not.toHaveBeenCalled();
    });

    it('devuelve false sin lanzar cuando el Panel esta caido (negativo)', async () => {
        // Arrange
        Product.findById.mockResolvedValue(null);
        axios.post.mockRejectedValue(new Error('ECONNREFUSED'));
        const orden = ordenPagada();

        // Act
        const ok = await syncSaleToPanel(orden);

        // Assert
        expect(ok).toBe(false);
        expect(orden.syncedToPanel).toBe(false);
    });

    it('storeName() usa "Tienda Online" cuando STORE_NAME no esta definido', () => {
        // Arrange
        delete process.env.STORE_NAME;

        // Act
        const nombre = storeName();

        // Assert
        expect(nombre).toBe('Tienda Online');
    });
});
