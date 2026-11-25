const express = require('express');
const router = express.Router();
const {
    getProducts,
    getProductById,
    createProduct,
    deleteProduct,
    updateProduct
} = require('../controllers/productController');
const auth = require('../middleware/authMiddleware');
// DEF-01: crear, editar y borrar productos exige rol admin. Antes bastaba con
// estar logueado, asi que cualquier cliente podia modificar el catalogo.
const admin = require('../middleware/adminMiddleware');

const multer = require('multer');
const upload = multer({ dest: 'uploads/' });
const { uploadProducts } = require('../controllers/uploadController');

// El catalogo no debe quedar en la cache del navegador. Safari en iOS
// reutilizaba la lista durante horas y seguia mostrando productos que ya
// estaban en stock 0 aunque el servidor ya los filtrara.
router.use((req, res, next) => {
    if (req.method === 'GET') res.set('Cache-Control', 'no-store');
    next();
});

router.get('/', getProducts);
router.get('/:id', getProductById);
router.get('/:id/similar', require('../controllers/productController').getSimilarProducts);
router.post('/', auth, admin, createProduct);
router.put('/:id', auth, admin, updateProduct);
router.post('/batch', auth, admin, upload.single('file'), uploadProducts);
router.delete('/:id', auth, admin, deleteProduct);

module.exports = router;
