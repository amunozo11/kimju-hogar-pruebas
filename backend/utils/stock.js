// TDD - fase roja: solo la firma publica, sin implementacion.
const noImplementado = () => {
    throw new Error('No implementado');
};

module.exports = {
    stockDisponible: noImplementado,
    verificarStock: async () => noImplementado(),
    describirFaltantes: noImplementado,
};
