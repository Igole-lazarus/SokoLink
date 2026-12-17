const axios = require('axios');
const moment = require('moment');
const mongoose = require('mongoose');
const Product = require('../Models/Product');
const Transaction = require('../Models/Transaction');
const sendEmail = require('../Utils/sendEmail');

async function emailCompletedPurchase(transactionId) {
    let purchase;
    try {
        purchase = await Transaction.findOneAndUpdate(
            {
                _id: transactionId,
                status: 'completed',
                receiptEmailStatus: { $in: ['pending', 'failed', null] },
            },
            { $set: { receiptEmailStatus: 'sending' } },
            { new: true }
        )
            .populate('buyer', 'name email')
            .lean();
    } catch (error) {
        console.error('Could not reserve purchase receipt email:', error);
        return 'failed';
    }

    if (!purchase) {
        try {
            const existingPurchase = await Transaction.findById(transactionId).select('receiptEmailStatus').lean();
            return existingPurchase?.receiptEmailStatus || 'pending';
        } catch (error) {
            console.error('Could not read purchase receipt email status:', error);
            return 'failed';
        }
    }

    try {
        if (!purchase.buyer?.email) {
            throw new Error('Purchase does not have a buyer email address.');
        }

        await sendEmail.sendPurchaseReceipt(purchase.buyer.email, purchase);
        await Transaction.updateOne(
            { _id: purchase._id, receiptEmailStatus: 'sending' },
            { $set: { receiptEmailStatus: 'sent', receiptEmailSentAt: new Date() } }
        );
        return 'sent';
    } catch (error) {
        console.error('Could not deliver purchase receipt email:', error);
        try {
            await Transaction.updateOne(
                { _id: purchase._id, receiptEmailStatus: 'sending' },
                { $set: { receiptEmailStatus: 'failed' } }
            );
        } catch (updateError) {
            console.error('Could not record failed purchase receipt email:', updateError);
        }
        return 'failed';
    }
}

exports.stkPush = async (req, res) => {
    const { phone } = req.body;
    const normalizedPhone = String(phone || '').replace(/\D/g, '');
    const formattedPhone = normalizedPhone.startsWith('0')
        ? `254${normalizedPhone.slice(1)}`
        : normalizedPhone;

    if (!/^254[17]\d{8}$/.test(formattedPhone)) {
        return res.status(400).json({ message: 'Enter a valid Kenyan Safaricom phone number.' });
    }

    let purchaseProducts = [];
    let purchaseQuantities = [];
    if (Array.isArray(req.body.productIds)) {
        const productIds = req.body.productIds;
        const quantities = req.body.quantities === undefined
            ? productIds.map(() => 1)
            : req.body.quantities;
        if (!productIds.length || productIds.length > 20
            || productIds.some((id) => !mongoose.isValidObjectId(id))
            || new Set(productIds.map(String)).size !== productIds.length
            || !Array.isArray(quantities)
            || quantities.length !== productIds.length
            || quantities.some((quantity) => !Number.isInteger(quantity) || quantity < 1 || quantity > 99)) {
            return res.status(400).json({ message: 'Your cart contains invalid products. Review it and try again.' });
        }
        purchaseQuantities = quantities;

        try {
            const products = await Product.find({ _id: { $in: productIds } }).select('name price seller');
            const productsById = new Map(products.map((product) => [String(product._id), product]));
            purchaseProducts = productIds.map((id) => productsById.get(String(id)));
        } catch (error) {
            console.error('Could not load cart products for checkout:', error);
            return res.status(500).json({ message: 'Could not load your cart for checkout.' });
        }

        if (purchaseProducts.some((product) => !product)) {
            return res.status(400).json({ message: 'A cart product is no longer available. Review your cart and try again.' });
        }
    } else if (req.params.productId) {
        if (!mongoose.isValidObjectId(req.params.productId)) {
            return res.status(404).json({ message: 'Product not found.' });
        }

        try {
            const product = await Product.findById(req.params.productId).select('name price seller');
            if (product) {
                purchaseProducts = [product];
                purchaseQuantities = [1];
            }
        } catch (error) {
            console.error('Could not load product for checkout:', error);
            return res.status(500).json({ message: 'Could not load this product for checkout.' });
        }

        if (!purchaseProducts.length) {
            return res.status(404).json({ message: 'Product not found.' });
        }
    }

    const amount = purchaseProducts.length
        ? purchaseProducts.reduce((total, product, index) => total + product.price * purchaseQuantities[index], 0)
        : Number(req.body.amount);
    if (!Number.isSafeInteger(amount) || amount < 1) {
        return res.status(400).json({
            message: purchaseProducts.length
                ? 'This product has an invalid price and cannot be purchased.'
                : 'Payment amount must be a whole number greater than zero.'
        });
    }

    const shortcode = process.env.MPESA_SHORTCODE;
    const passkey = process.env.MPESA_PASSKEY;
    const configuredCallbackUrl = process.env.MPESA_CALLBACK_URL;

    if (!shortcode || !passkey || !configuredCallbackUrl) {
        console.error('M-Pesa STK Push configuration is incomplete.');
        return res.status(500).json({ message: 'M-Pesa payments are not configured on the server.' });
    }

    const callbackUrl = configuredCallbackUrl.endsWith('/callback')
        ? configuredCallbackUrl
        : `${configuredCallbackUrl.replace(/\/+$/, '')}/callback`;
    const timestamp = moment().utcOffset(180).format('YYYYMMDDHHmmss');
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');

    try {
        const response = await axios.post(
            'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest',
            {
                BusinessShortCode: shortcode,
                Password: password,
                Timestamp: timestamp,
                TransactionType: 'CustomerPayBillOnline',
                Amount: Number(amount),
                PartyA: formattedPhone,
                PartyB: shortcode,
                PhoneNumber: formattedPhone,
                CallBackURL: callbackUrl,
                AccountReference: 'SokoLink',
                TransactionDesc: 'SokoLink',
            },
            {
                headers: {
                    Authorization: `Bearer ${req.mpesaToken}`,
                },
            }
        );

        const result = response.data;
        if (String(result?.ResponseCode) !== '0' || !result?.CheckoutRequestID) {
            const message = result?.ResponseDescription
                || result?.CustomerMessage
                || 'Safaricom did not accept the STK Push request.';
            return res.status(502).json({ message });
        }

        const transactionUpdate = {
            $setOnInsert: {
                checkoutRequestID: result.CheckoutRequestID,
                merchantRequestID: result.MerchantRequestID,
                status: 'pending',
                resultDesc: result.CustomerMessage || 'STK Push sent; awaiting payment confirmation.',
            },
        };
        if (purchaseProducts.length) {
            const productNames = purchaseProducts.map((product) => product.name);
            transactionUpdate.$set = {
                buyer: req.user._id,
                ...(purchaseProducts.length === 1 && {
                    product: purchaseProducts[0]._id,
                    seller: purchaseProducts[0].seller,
                }),
                products: purchaseProducts.map((product, index) => ({
                    product: product._id,
                    productName: product.name,
                    seller: product.seller,
                    quantity: purchaseQuantities[index],
                    amount: product.price * purchaseQuantities[index],
                })),
                productName: productNames.join(', '),
                amount,
            };
        } else {
            transactionUpdate.$set = { buyer: req.user._id };
            transactionUpdate.$setOnInsert.amount = amount;
        }

        const transaction = await Transaction.findOneAndUpdate(
            { checkoutRequestID: result.CheckoutRequestID },
            transactionUpdate,
            { upsert: true, new: true }
        );
        if (purchaseProducts.length && transaction.status === 'completed') {
            emailCompletedPurchase(transaction._id).catch((error) => {
                console.error('Unexpected purchase receipt email error:', error);
            });
        }

        return res.status(200).json({
            message: result.CustomerMessage || 'STK Push sent. Check your phone to complete payment.',
            data: result,
        });
    } catch (error) {
        console.error('STK Push error:', error.response?.data || error.message);
        const details = error.response?.data;
        return res.status(error.response ? 502 : 500).json({
            message: details?.errorMessage
                || details?.error_description
                || details?.ResponseDescription
                || details?.message
                || 'Could not send the M-Pesa payment prompt. For sandbox payments, use the Safaricom test number 254708374149 and check the Daraja sandbox configuration.',
        });
    }
};

exports.stkCallback = async (req, res) => {
    const callbackData = req.body?.Body?.stkCallback;
    if (!callbackData?.CheckoutRequestID || callbackData.ResultCode === undefined
        || callbackData.ResultCode === null || callbackData.ResultCode === ''
        || !Number.isInteger(Number(callbackData.ResultCode))) {
        console.error('Received an invalid M-Pesa callback payload.');
        return res.status(400).send('Invalid callback');
    }

    const {
        MerchantRequestID,
        CheckoutRequestID,
        ResultCode,
        ResultDesc,
        CallbackMetadata,
    } = callbackData;
    const metadata = CallbackMetadata?.Item || [];
    const valueFor = (name) => metadata.find((item) => item.Name === name)?.Value;
    const transactionDate = valueFor('TransactionDate');
    const succeeded = Number(ResultCode) === 0
        && Array.isArray(CallbackMetadata?.Item)
        && Boolean(valueFor('MpesaReceiptNumber'));

    try {
        const transaction = await Transaction.findOneAndUpdate(
            { checkoutRequestID: CheckoutRequestID },
            {
                $set: {
                    merchantRequestID: MerchantRequestID,
                    checkoutRequestID: CheckoutRequestID,
                    resultCode: Number(ResultCode),
                    resultDesc: ResultDesc || (succeeded ? 'Payment completed.' : 'Payment failed.'),
                    status: succeeded ? 'completed' : 'failed',
                    ...(succeeded && {
                        amount: valueFor('Amount'),
                        mpesaReceiptNumber: valueFor('MpesaReceiptNumber'),
                        phoneNumber: valueFor('PhoneNumber')?.toString(),
                        ...(transactionDate && moment(
                            String(transactionDate),
                            'YYYYMMDDHHmmss',
                            true
                        ).isValid() && {
                            transactionDate: moment(
                                String(transactionDate),
                                'YYYYMMDDHHmmss',
                                true
                            ).toDate(),
                        }),
                    }),
                },
            },
            { upsert: true, new: true, runValidators: true }
        );
        if (succeeded && transaction?.buyer) {
            emailCompletedPurchase(transaction._id).catch((error) => {
                console.error('Unexpected purchase receipt email error:', error);
            });
        }
        return res.status(200).send('Callback received');
    } catch (error) {
        console.error('Error saving M-Pesa callback:', error);
        return res.status(500).send('Could not save callback');
    }
};

exports.resendPurchaseReceipt = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.purchaseId)) {
        return res.status(400).json({ message: 'Invalid purchase ID.' });
    }

    try {
        const purchase = await Transaction.findOne({
            _id: req.params.purchaseId,
            buyer: req.user._id,
            status: 'completed',
        }).select('_id receiptEmailStatus');

        if (!purchase) {
            return res.status(404).json({ message: 'Completed purchase not found.' });
        }
        if (purchase.receiptEmailStatus === 'sent') {
            return res.status(200).json({ message: 'The receipt has already been sent.', receiptEmailStatus: 'sent' });
        }
        if (purchase.receiptEmailStatus === 'sending') {
            return res.status(409).json({ message: 'The receipt is currently being sent.', receiptEmailStatus: 'sending' });
        }

        const receiptEmailStatus = await emailCompletedPurchase(purchase._id);
        if (receiptEmailStatus !== 'sent') {
            return res.status(502).json({
                message: 'Could not send the receipt email. Please try again.',
                receiptEmailStatus,
            });
        }
        return res.status(200).json({ message: 'Receipt email sent.', receiptEmailStatus });
    } catch (error) {
        console.error('Could not resend purchase receipt:', error);
        return res.status(500).json({ message: 'Could not resend your purchase receipt.' });
    }
};
