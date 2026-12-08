const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 120
    },
    description: {
        type: String,
        required: true,
        trim: true,
        maxlength: 2000
    },
    price: {
        type: Number,
        required: true,
        min: 1,
        validate: {
            validator: Number.isSafeInteger,
            message: 'Product price must be a whole number of Kenyan shillings.'
        }
    },
    photoUrl: {
        type: String,
        required: true
    },
    photoData: {
        type: Buffer,
        select: false
    },
    photoContentType: {
        type: String,
        enum: ['image/jpeg', 'image/png', 'image/webp'],
        select: false
    },
    seller: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Staff',
        required: true,
        index: true
    }
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);
