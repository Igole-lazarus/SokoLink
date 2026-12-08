const express = require('express');
const { listProducts, listSellerProducts, createProduct, getProductPhoto } = require('../Controllers/productController');
const uploadProductPhoto = require('../Middleware/productUpload');
const { protect, authorize } = require('../Middleware/authMiddleware');

const router = express.Router();

router.get('/', listProducts);
router.get('/mine', protect, authorize('seller'), listSellerProducts);
router.get('/:productId/photo', getProductPhoto);
router.post('/', protect, authorize('seller'), uploadProductPhoto, createProduct);

module.exports = router;
