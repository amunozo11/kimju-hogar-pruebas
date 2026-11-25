const stockDisponible = (producto, variacion) => {
    if (!producto || producto.status === 'inactive') return 0;
    if (variacion) {
        const talla = (producto.sizes || []).find((s) => String(s.size) === String(variacion));
        if (talla) return Number(talla.stock) || 0;
        const color = (producto.colors || []).find((c) => String(c.color) === String(variacion));
        if (color) return Number(color.stock) || 0;
    }
    return Number(producto.stock) || 0;
};

const verificarStock = async (items, buscarProducto) => {
    const faltantes = [];
    for (const item of items) {
        const producto = await buscarProducto(item.product);
        const pedido = Number(item.quantity) || 0;
        const disponible = stockDisponible(producto, item.selectedVariation);
        if (pedido < 1 || disponible < pedido) {
            faltantes.push({
                product: item.product,
                name: (producto && producto.name) || item.name,
                selectedVariation: item.selectedVariation || null,
                available: Math.max(0, disponible),
            });
        }
    }
    return faltantes;
};

const describirFaltantes = (faltantes) =>
    faltantes
        .map((a) =>
            `${a.name}${a.selectedVariation ? ` (${a.selectedVariation})` : ''}` +
            `${a.available > 0 ? `: quedan ${a.available}` : ': agotado'}`
        )
        .join(', ');

module.exports = { stockDisponible, verificarStock, describirFaltantes };
