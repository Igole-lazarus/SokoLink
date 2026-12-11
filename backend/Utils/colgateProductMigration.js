const fs = require('fs/promises');
const path = require('path');
const Product = require('../Models/Product');

const colgateImagePath = path.join(__dirname, '..', 'Assets', 'colgate.png');

async function fixColgateProduct() {
    const photoData = await fs.readFile(colgateImagePath);
    const products = await Product.find({ name: /^calgate$/i }).select('_id').lean();

    for (const product of products) {
        await Product.updateOne(
            { _id: product._id },
            {
                $set: {
                    name: 'COLGATE',
                    photoUrl: `/api/products/${product._id}/photo?v=colgate`,
                    photoData,
                    photoContentType: 'image/png'
                }
            }
        );
    }

    return products.length;
}

module.exports = fixColgateProduct;
