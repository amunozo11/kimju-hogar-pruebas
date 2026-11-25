/**
 * Disponibilidad de stock antes de crear una orden.
 *
 * El carrito vive en el telefono del cliente (a veces desde hace dias) y puede
 * traer productos que ya se agotaron. Si el cliente eligio talla o color, lo
 * que cuenta es el stock de ESA variacion: el Panel guarda el global y el de
 * cada variacion por separado.
 *
 * Desarrollado con TDD (tests/unit/stock.test.js).
 */

const aNumero = (valor) => Number(valor) || 0;
const coincide = (a, b) => String(a) === String(b);

/**
 * Unidades que se pueden vender de un producto para la variacion elegida.
 * Un producto inexistente o inactivo tiene 0 unidades.
 */
const stockDisponible = (producto, variacion) => {
    if (!producto || producto.status === 'inactive') return 0;

    if (variacion) {
        const variante =
            (producto.sizes || []).find((s) => coincide(s.size, variacion)) ||
            (producto.colors || []).find((c) => coincide(c.color, variacion));
        if (variante) return aNumero(variante.stock);
    }

    return aNumero(producto.stock);
};

/**
 * Revisa cada item de la orden y devuelve los que no se pueden atender.
 *
 * @param {Array<{product: string, quantity: number, selectedVariation?: string, name?: string}>} items
 * @param {(id: string) => Promise<object|null>} buscarProducto  Acceso al repositorio (inyectado para poder probarlo).
 * @returns {Promise<Array<{product, name, selectedVariation, available}>>}
 */
const verificarStock = async (items, buscarProducto) => {
    const faltantes = [];

    for (const item of items) {
        const producto = await buscarProducto(item.product);
        const pedido = aNumero(item.quantity);
        const disponible = stockDisponible(producto, item.selectedVariation);

        if (pedido < 1 || disponible < pedido) {
            faltantes.push({
                product: item.product,
                name: producto?.name || item.name,
                selectedVariation: item.selectedVariation || null,
                available: Math.max(0, disponible),
            });
        }
    }

    return faltantes;
};

/** Mensaje legible para el cliente: "Taza: quedan 2, Lámpara (Rosa): agotado". */
const describirFaltantes = (faltantes) =>
    faltantes
        .map(({ name, selectedVariation, available }) => {
            const variante = selectedVariation ? ` (${selectedVariation})` : '';
            const estado = available > 0 ? `: quedan ${available}` : ': agotado';
            return `${name}${variante}${estado}`;
        })
        .join(', ');

module.exports = { stockDisponible, verificarStock, describirFaltantes };
