const mongoose = require('mongoose');
const Product = require('../Models/Product');

exports.listProducts = async(req, res) => {
    try {
        const products = await Product.find()
            .select('name description price photoUrl seller createdAt')
            .populate(
                'seller',
                'name sellerApplication.shopName sellerApplication.market sellerApplication.kakumaPart sellerApplication.block sellerApplication.zone'
            )
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({ products });
    } catch (error) {
        console.error('Could not load products:', error);
        return res.status(500).json({ message: 'Could not load marketplace products.' });
    }
};

exports.listSellerProducts = async(req, res) => {
    try {
        const products = await Product.find({ seller: req.user._id })
            .select('name description price photoUrl createdAt')
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({ products });
    } catch (error) {
        console.error('Could not load seller products:', error);
        return res.status(500).json({ message: 'Could not load your product listings.' });
    }
};

exports.getProductPhoto = async(req, res) => {
    const { productId } = req.params;

    if (!mongoose.isValidObjectId(productId)) {
        return res.status(400).json({ message: 'Invalid product ID.' });
    }

    try {
        const product = await Product.findById(productId).select('+photoData +photoContentType');
        if (!product?.photoData || !product.photoContentType) {
            return res.status(404).json({ message: 'Product photo not found.' });
        }

        res.set('Cache-Control', 'public, max-age=86400');
        res.set('X-Content-Type-Options', 'nosniff');
        return res.type(product.photoContentType).send(product.photoData);
    } catch (error) {
        console.error('Could not load product photo:', error);
        return res.status(500).json({ message: 'Could not load the product photo.' });
    }
};

exports.updateProductPhoto = async(req, res) => {
    const { productId } = req.params;

    if (!mongoose.isValidObjectId(productId)) {
        return res.status(400).json({ message: 'Invalid product ID.' });
    }

    if (!req.file) {
        return res.status(400).json({ message: 'Please choose a product photo.' });
    }

    try {
        const product = await Product.findById(productId);
        if (!product) {
            return res.status(404).json({ message: 'Product not found.' });
        }

        if (String(product.seller) !== String(req.user._id)) {
            return res.status(403).json({ message: 'You can only update photos for your own products.' });
        }

        product.photoData = req.file.buffer;
        product.photoContentType = req.file.mimetype;
        product.photoUrl = `/api/products/${product._id}/photo?v=${Date.now()}`;
        await product.save();

        return res.status(200).json({
            message: 'Product photo updated successfully.',
            photoUrl: product.photoUrl
        });
    } catch (error) {
        console.error('Could not update product photo:', error);
        return res.status(500).json({ message: 'Could not update the product photo.' });
    }
};

exports.createProduct = async(req, res) => {
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    const price = Number(req.body.price);

    if (!name || name.length > 120) {
        return res.status(400).json({ message: 'Product name is required and must be 120 characters or fewer.' });
    }

    if (!description || description.length > 2000) {
        return res.status(400).json({ message: 'Description is required and must be 2,000 characters or fewer.' });
    }

    if (!Number.isSafeInteger(price) || price < 1) {
        return res.status(400).json({ message: 'Enter a whole-KES product price greater than zero.' });
    }

    if (!req.file) {
        return res.status(400).json({ message: 'Please choose a product photo.' });
    }

    try {
        const product = new Product({
            name,
            description,
            price,
            photoUrl: '',
            photoData: req.file.buffer,
            photoContentType: req.file.mimetype,
            seller: req.user._id
        });
        product.photoUrl = `/api/products/${product._id}/photo?v=${Date.now()}`;
        await product.save();

        return res.status(201).json({
            message: 'Product listed successfully.',
            product: {
                _id: product._id,
                name: product.name,
                description: product.description,
                price: product.price,
                photoUrl: product.photoUrl,
                seller: product.seller,
                createdAt: product.createdAt
            }
        });
    } catch (error) {
        console.error('Could not create product listing:', error);
        return res.status(500).json({ message: 'Could not create the product listing.' });
    }
};
