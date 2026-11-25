/**
 * Modulos: middleware/authMiddleware.js y middleware/adminMiddleware.js
 * Control de acceso: token JWT en x-auth-token y rol de administrador.
 *
 * - El reloj se controla con jest.useFakeTimers() para probar la expiracion
 *   del token sin esperar tiempo real.
 * - User (repositorio) es un stub para adminMiddleware.
 */
jest.mock('../../models/User', () => ({ findById: jest.fn() }));

const jwt = require('jsonwebtoken');
const User = require('../../models/User');
const auth = require('../../middleware/authMiddleware');
const admin = require('../../middleware/adminMiddleware');

const SECRETO = 'secreto-unitario';

const crearRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    res.send = jest.fn().mockReturnValue(res);
    return res;
};

const crearReq = (token) => ({ header: jest.fn((nombre) => (nombre === 'x-auth-token' ? token : undefined)) });

describe('middleware/authMiddleware', () => {
    let res;
    let next;

    beforeEach(() => {
        process.env.JWT_SECRET = SECRETO;
        res = crearRes();
        next = jest.fn();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('deja pasar y expone req.user cuando el token es valido', () => {
        // Arrange
        const token = jwt.sign({ user: { id: 'u1', role: 'user' } }, SECRETO);
        const req = crearReq(token);

        // Act
        auth(req, res, next);

        // Assert
        expect(next).toHaveBeenCalledTimes(1);
        expect(req.user).toEqual({ id: 'u1', role: 'user' });
    });

    it('responde 401 cuando no llega el encabezado x-auth-token (negativo)', () => {
        // Arrange
        const req = crearReq(undefined);

        // Act
        auth(req, res, next);

        // Assert
        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({ msg: 'No token, authorization denied' });
        expect(next).not.toHaveBeenCalled();
    });

    it('responde 401 cuando el token esta firmado con otro secreto (negativo)', () => {
        // Arrange
        const token = jwt.sign({ user: { id: 'u1' } }, 'otro-secreto');

        // Act
        auth(crearReq(token), res, next);

        // Assert
        expect(res.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
    });

    it('rechaza un token un segundo despues de expirar (caso limite con reloj simulado)', () => {
        // Arrange
        jest.useFakeTimers({ now: new Date('2026-01-01T00:00:00Z') });
        const token = jwt.sign({ user: { id: 'u1' } }, SECRETO, { expiresIn: 60 });
        jest.setSystemTime(new Date('2026-01-01T00:01:01Z'));

        // Act
        auth(crearReq(token), res, next);

        // Assert
        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({ msg: 'Token is not valid' });
    });
});

describe('middleware/adminMiddleware', () => {
    let res;
    let next;

    beforeEach(() => {
        jest.clearAllMocks();
        res = crearRes();
        next = jest.fn();
    });

    it('permite el paso a un usuario con rol admin', async () => {
        // Arrange
        User.findById.mockResolvedValue({ role: 'admin' });

        // Act
        await admin({ user: { id: 'a1' } }, res, next);

        // Assert
        expect(User.findById).toHaveBeenCalledWith('a1');
        expect(next).toHaveBeenCalled();
    });

    it('responde 403 a un cliente normal (negativo)', async () => {
        // Arrange
        User.findById.mockResolvedValue({ role: 'user' });

        // Act
        await admin({ user: { id: 'u1' } }, res, next);

        // Assert
        expect(res.status).toHaveBeenCalledWith(403);
        expect(next).not.toHaveBeenCalled();
    });

    it('responde 403 si el usuario del token ya no existe (caso limite)', async () => {
        // Arrange
        User.findById.mockResolvedValue(null);

        // Act
        await admin({ user: { id: 'fantasma' } }, res, next);

        // Assert
        expect(res.status).toHaveBeenCalledWith(403);
    });

    it('responde 500 si la base de datos falla', async () => {
        // Arrange
        jest.spyOn(console, 'error').mockImplementation(() => {});
        User.findById.mockRejectedValue(new Error('db caida'));

        // Act
        await admin({ user: { id: 'u1' } }, res, next);

        // Assert
        expect(res.status).toHaveBeenCalledWith(500);
        console.error.mockRestore();
    });
});
