/**
 * Modulo desarrollado con TDD: utils/stock.js
 *
 * Regla de negocio: antes de crear una orden hay que comprobar que hay
 * unidades suficientes. Si el cliente eligio una talla o un color, cuenta el
 * stock de ESA variacion, no el global (el Panel los guarda por separado).
 */
const { stockDisponible, verificarStock, describirFaltantes } = require('../../utils/stock');

describe('utils/stock (TDD)', () => {
    let catalogo;
    let buscarProducto;

    beforeEach(() => {
        catalogo = {
            taza: { _id: 'taza', name: 'Taza Kawaii', stock: 12, status: 'active', sizes: [], colors: [] },
            lampara: { _id: 'lampara', name: 'Lámpara Luna', stock: 5, status: 'active', sizes: [], colors: [{ color: 'Rosa', stock: 1 }, { color: 'Blanca', stock: 4 }] },
            tenis: { _id: 'tenis', name: 'Tenis', stock: 9, status: 'active', sizes: [{ size: '38', stock: 0 }, { size: '39', stock: 3 }], colors: [] },
            florero: { _id: 'florero', name: 'Florero', stock: 4, status: 'inactive', sizes: [], colors: [] },
        };
        // Stub del repositorio: la funcion recibe el id y devuelve el producto.
        buscarProducto = jest.fn(async (id) => catalogo[id] || null);
    });

    describe('stockDisponible()', () => {
        it('usa el stock global cuando no se elige variacion', () => {
            // Arrange
            const producto = catalogo.taza;

            // Act
            const disponible = stockDisponible(producto, null);

            // Assert
            expect(disponible).toBe(12);
        });

        it('usa el stock del color elegido y no el global', () => {
            // Arrange
            const producto = catalogo.lampara;

            // Act
            const disponible = stockDisponible(producto, 'Rosa');

            // Assert
            expect(disponible).toBe(1);
        });

        it('usa el stock de la talla elegida aunque sea cero (caso limite)', () => {
            // Arrange
            const producto = catalogo.tenis;

            // Act
            const disponible = stockDisponible(producto, '38');

            // Assert
            expect(disponible).toBe(0);
        });

        it('devuelve 0 para productos inexistentes o inactivos (negativo)', () => {
            // Arrange
            const inexistente = null;

            // Act
            const resultado = [stockDisponible(inexistente, null), stockDisponible(catalogo.florero, null)];

            // Assert
            expect(resultado).toEqual([0, 0]);
        });
    });

    describe('verificarStock()', () => {
        it('no reporta faltantes cuando todo alcanza', async () => {
            // Arrange
            const items = [{ product: 'taza', quantity: 12 }, { product: 'lampara', quantity: 4, selectedVariation: 'Blanca' }];

            // Act
            const faltantes = await verificarStock(items, buscarProducto);

            // Assert
            expect(faltantes).toEqual([]);
            expect(buscarProducto).toHaveBeenCalledTimes(2);
        });

        it('reporta cuantas unidades quedan cuando se pide una de mas (caso limite)', async () => {
            // Arrange
            const items = [{ product: 'taza', quantity: 13, name: 'Taza Kawaii' }];

            // Act
            const faltantes = await verificarStock(items, buscarProducto);

            // Assert
            expect(faltantes).toEqual([{ product: 'taza', name: 'Taza Kawaii', selectedVariation: null, available: 12 }]);
        });

        it('rechaza cantidades menores a 1 o no numericas (negativo)', async () => {
            // Arrange
            const items = [{ product: 'taza', quantity: 0 }, { product: 'taza', quantity: 'dos' }];

            // Act
            const faltantes = await verificarStock(items, buscarProducto);

            // Assert
            expect(faltantes).toHaveLength(2);
        });

        it('marca como agotado un producto que ya no existe (negativo)', async () => {
            // Arrange
            const items = [{ product: 'borrado', quantity: 1, name: 'Producto borrado' }];

            // Act
            const faltantes = await verificarStock(items, buscarProducto);

            // Assert
            expect(faltantes).toEqual([{ product: 'borrado', name: 'Producto borrado', selectedVariation: null, available: 0 }]);
        });
    });

    describe('describirFaltantes()', () => {
        it('arma el mensaje para el cliente con variaciones y unidades restantes', () => {
            // Arrange
            const faltantes = [
                { name: 'Taza Kawaii', selectedVariation: null, available: 2 },
                { name: 'Lámpara Luna', selectedVariation: 'Rosa', available: 0 },
            ];

            // Act
            const mensaje = describirFaltantes(faltantes);

            // Assert
            expect(mensaje).toBe('Taza Kawaii: quedan 2, Lámpara Luna (Rosa): agotado');
        });
    });
});
