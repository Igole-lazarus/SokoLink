const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
    merchantRequestID: { type: String },
    checkoutRequestID: { type: String, required: true },
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', index: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    products: [{
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        productName: { type: String },
        seller: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
        quantity: { type: Number, default: 1 },
        amount: { type: Number },
    }],
    productName: { type: String },
    resultCode: { type: Number },
    resultDesc: { type: String },
    status: {
        type: String,
        enum: ['pending', 'completed', 'failed'],
        default: 'pending',
        required: true,
    },
    receiptEmailStatus: {
        type: String,
        enum: ['pending', 'sending', 'sent', 'failed'],
        default: 'pending',
    },
    receiptEmailSentAt: { type: Date },
    amount: { type: Number },
    mpesaReceiptNumber: { type: String },
    phoneNumber: { type: String },
    transactionDate: { type: Date },
}, { timestamps: true });

module.exports = mongoose.model('Transaction', transactionSchema);