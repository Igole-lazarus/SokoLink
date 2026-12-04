const express = require('express');
const router = express.Router();
const { generateToken } = require('../Middleware/mpesaAuth');
const { stkPush, stkCallback, resendPurchaseReceipt } = require('../Controllers/mpesaController');
const Transaction = require('../Models/Transaction');
const { protect, authorize } = require('../Middleware/authMiddleware');

// @route   POST /api/mpesa/stkpush
// @desc    Initiate M-Pesa STK Push payment request
// @access  Buyer
router.post('/stkpush', protect, authorize('buyer'), generateToken, stkPush);
router.post('/cart/stkpush', protect, authorize('buyer'), generateToken, stkPush);
router.post('/products/:productId/stkpush', protect, authorize('buyer'), generateToken, stkPush);

router.get('/purchases/mine', protect, authorize('buyer'), async (req, res) => {
  try {
    const purchases = await Transaction.find({
      buyer: req.user._id,
      status: 'completed',
    })
      .select('products product seller productName amount mpesaReceiptNumber transactionDate createdAt status receiptEmailStatus')
      .populate({
        path: 'products.seller',
        select: 'name sellerApplication.shopName',
      })
      .populate({
        path: 'products.product',
        select: 'name seller',
        populate: {
          path: 'seller',
          select: 'name sellerApplication.shopName',
        },
      })
      .populate({
        path: 'seller',
        select: 'name sellerApplication.shopName',
      })
      .populate({
        path: 'product',
        select: 'name seller',
        populate: {
          path: 'seller',
          select: 'name sellerApplication.shopName',
        },
      })
      .sort({ transactionDate: -1, createdAt: -1 })
      .lean();

    return res.status(200).json({ purchases });
  } catch (error) {
    console.error('Could not load buyer purchase activity:', error);
    return res.status(500).json({ message: 'Could not load your completed purchases.' });
  }
});
router.post('/purchases/:purchaseId/receipt', protect, authorize('buyer'), resendPurchaseReceipt);

// @route   POST /api/mpesa/callback
// @desc    M-Pesa transaction callback endpoint (receives payment status from Safaricom)
// @access  Public
router.post('/callback', stkCallback);

// @route   GET /api/mpesa/status/:checkoutRequestId
// @desc    Check status of an ongoing M-Pesa transaction
// @access  Buyer
router.get('/status/:checkoutRequestId', protect, authorize('buyer'), async (req, res) => {
  try {
    const { checkoutRequestId } = req.params;

    const transaction = await Transaction.findOne({
      checkoutRequestID: checkoutRequestId,
      buyer: req.user._id,
    })
      .select('status resultDesc');

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Payment status is not available yet. Please try again shortly.',
      });
    }

    return res.status(200).json({
      success: true,
      checkoutRequestId,
      status: transaction.status,
      message: transaction.resultDesc,
    });
  } catch (error) {
    console.error('Error checking M-Pesa status:', error);
    return res.status(500).json({ success: false, message: 'Could not check M-Pesa payment status.' });
  }
});

module.exports = router;