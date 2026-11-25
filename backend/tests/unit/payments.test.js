/**
 * Modulo: config/payments.js
 * Reglas de negocio del catalogo de medios de pago: normalizacion del codigo
 * que llega del checkout, etiqueta contable para el Panel y recargo por medio.
 */
const {
    normalizePaymentMethod,
    getReportLabel,
    surchargePercent,
    applySurcharge,
    INSTALLMENT_METHOD_CODES,
} = require('../../config/payments');

describe('config/payments - catalogo de medios de pago', () => {
    const ENV_ORIGINAL = { ...process.env };

    beforeEach(() => {
        // Cada prueba arranca sin recargos configurados.
        delete process.env.ADDI_SURCHARGE_PERCENT;
        delete process.env.SISTECREDITO_SURCHARGE_PERCENT;
    });

    afterEach(() => {
        process.env = { ...ENV_ORIGINAL };
    });

    describe('normalizePaymentMethod()', () => {
        it('convierte variantes con minusculas, espacios y tildes al codigo canonico', () => {
            // Arrange
            const entradas = ['addi', '  Wompi ', 'sistecrédito', 'SISTECRÉDITO'];

            // Act
            const resultado = entradas.map(normalizePaymentMethod);

            // Assert
            expect(resultado).toEqual(['ADDI', 'WOMPI', 'SISTECREDITO', 'SISTECREDITO']);
        });

        it('devuelve null cuando el valor esta vacio o es undefined (caso limite)', () => {
            // Arrange
            const vacios = ['', null, undefined];

            // Act
            const resultado = vacios.map(normalizePaymentMethod);

            // Assert
            expect(resultado).toEqual([null, null, null]);
        });

        it('devuelve null para un medio de pago que no existe en el catalogo (negativo)', () => {
            // Arrange
            const desconocido = 'PAYPAL';

            // Act
            const resultado = normalizePaymentMethod(desconocido);

            // Assert
            expect(resultado).toBeNull();
        });
    });

    describe('getReportLabel()', () => {
        it('devuelve la etiqueta contable con tilde para Sistecredito', () => {
            // Arrange
            const codigo = 'sistecredito';

            // Act
            const etiqueta = getReportLabel(codigo);

            // Assert
            expect(etiqueta).toBe('Sistecrédito');
        });

        it('agrupa en "Otros" cualquier medio no reconocido (negativo)', () => {
            // Arrange
            const codigo = 'EFECTIVO';

            // Act
            const etiqueta = getReportLabel(codigo);

            // Assert
            expect(etiqueta).toBe('Otros');
        });
    });

    describe('applySurcharge()', () => {
        it('suma el recargo configurado y redondea al peso', () => {
            // Arrange
            process.env.ADDI_SURCHARGE_PERCENT = '9.89';

            // Act
            const r = applySurcharge(100000, 'ADDI');

            // Assert
            expect(r).toEqual({ base: 100000, percentage: 9.89, amount: 9890, total: 109890 });
        });

        it('no recarga nada cuando el porcentaje no esta configurado (caso limite)', () => {
            // Arrange
            const base = 55000;

            // Act
            const r = applySurcharge(base, 'ADDI');

            // Assert
            expect(r).toEqual({ base: 55000, percentage: 0, amount: 0, total: 55000 });
        });

        it('trata montos negativos o no numericos como cero (negativo)', () => {
            // Arrange
            process.env.SISTECREDITO_SURCHARGE_PERCENT = '5';

            // Act
            const negativo = applySurcharge(-5000, 'SISTECREDITO');
            const texto = applySurcharge('abc', 'SISTECREDITO');

            // Assert
            expect(negativo.total).toBe(0);
            expect(texto.total).toBe(0);
        });

        it('ignora porcentajes invalidos en el entorno (negativo)', () => {
            // Arrange
            process.env.ADDI_SURCHARGE_PERCENT = '-3';

            // Act
            const porcentaje = surchargePercent('ADDI');

            // Assert
            expect(porcentaje).toBe(0);
        });
    });

    it('solo Addi y Sistecredito se consideran medios a cuotas', () => {
        // Arrange
        const esperados = ['ADDI', 'SISTECREDITO'];

        // Act
        const cuotas = [...INSTALLMENT_METHOD_CODES].sort();

        // Assert
        expect(cuotas).toEqual(esperados);
    });
});
