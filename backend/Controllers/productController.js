const fs = require('fs');
const Product = require('../Models/Product');

async function removeUploadedPhoto(filePath) {
    if (!filePath) return;

    try {
        await fs.promises.unlink(filePath);
    } catch (error) {
        if (error.code !== 'ENOENT') {
            console.error('Could not remove rejected product photo:', error);
        }
    }
}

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

exports.createProduct = async(req, res) => {
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    const price = Number(req.body.price);

    if (!name || name.length > 120) {
        await removeUploadedPhoto(req.file?.path);
        return res.status(400).json({ message: 'Product name is required and must be 120 characters or fewer.' });
    }

    if (!description || description.length > 2000) {
        await removeUploadedPhoto(req.file?.path);
        return res.status(400).json({ message: 'Description is required and must be 2,000 characters or fewer.' });
    }

    if (!Number.isSafeInteger(price) || price < 1) {
        await removeUploadedPhoto(req.file?.path);
        return res.status(400).json({ message: 'Enter a whole-KES product price greater than zero.' });
    }

    if (!req.file) {
        return res.status(400).json({ message: 'Please choose a product photo.' });
    }

    try {
        const product = await Product.create({
            name,
            description,
            price,
            photoUrl: `/uploads/products/${req.file.filename}`,
            seller: req.user._id
        });

        return res.status(201).json({ message: 'Product listed successfully.', product });
    } catch (error) {
        await removeUploadedPhoto(req.file.path);
        console.error('Could not create product listing:', error);
        return res.status(500).json({ message: 'Could not create the product listing.' });
    }
};
