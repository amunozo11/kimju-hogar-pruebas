const express = require('express');
const router = express.Router();
const { getCategories, createCategory, deleteCategory, updateCategory } = require('../controllers/categoryController');
const auth = require('../middleware/authMiddleware');
// DEF-01: modificar categorias exige rol admin (antes bastaba con estar logueado).
const admin = require('../middleware/adminMiddleware');

router.get('/', getCategories);
router.post('/', auth, admin, createCategory);
router.put('/:id', auth, admin, updateCategory);
router.delete('/:id', auth, admin, deleteCategory);

module.exports = router;
