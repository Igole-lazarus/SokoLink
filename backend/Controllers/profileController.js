const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
const Staff = require('../Models/Staff');
const Transaction = require('../Models/Transaction');
const Product = require('../Models/Product');
const sendOTPEmail = require('../Utils/sendEmail');

const profileUploadDirectory = path.resolve(__dirname, '..', 'Uploads', 'profiles');
const productUploadDirectory = path.resolve(__dirname, '..', 'Uploads', 'products');
const PROFILE_OTP_TTL_MS = 10 * 60 * 1000;
const SELLER_MARKETS = ['Ethiopia Market', 'Hong Kong Market', 'Kakuma 3 Market', 'Burundian Market'];
const normalizeEmail = (email) => String(email || '').trim().toLowerCase();
const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());

async function removeProfilePhoto(photoUrl) {
    const prefix = '/uploads/profiles/';
    if (!photoUrl || !photoUrl.startsWith(prefix)) return true;

    const relativePath = photoUrl.slice(prefix.length);
    const filename = path.basename(relativePath);
    if (!filename || filename !== relativePath) return false;
    const filePath = path.resolve(profileUploadDirectory, filename);
    if (path.dirname(filePath) !== profileUploadDirectory) return false;

    try {
        await fs.promises.unlink(filePath);
        return true;
    } catch (error) {
        if (error.code === 'ENOENT') return true;
        console.error('Could not remove profile photo:', error);
        return false;
    }
}

async function removeProductPhoto(photoUrl) {
    const prefix = '/uploads/products/';
    if (!photoUrl || !photoUrl.startsWith(prefix)) return true;

    const relativePath = photoUrl.slice(prefix.length);
    const filename = path.basename(relativePath);
    if (!filename || filename !== relativePath) return false;
    const filePath = path.resolve(productUploadDirectory, filename);
    if (path.dirname(filePath) !== productUploadDirectory) return false;

    try {
        await fs.promises.unlink(filePath);
        return true;
    } catch (error) {
        if (error.code === 'ENOENT') return true;
        console.error('Could not remove product photo:', error);
        return false;
    }
}

exports.getProfile = async(req, res) => {
    return res.status(200).json({
        user: {
            id: req.user._id,
            name: req.user.name,
            email: req.user.email,
            pendingEmail: req.user.pendingEmail || '',
            role: req.user.role,
            profilePhotoUrl: req.user.profilePhotoUrl || '',
            sellerApplication: req.user.sellerApplication || null
        }
    });
};

exports.updateProfile = async(req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const hasEmail = Object.prototype.hasOwnProperty.call(req.body || {}, 'email');
    const hasMarket = Object.prototype.hasOwnProperty.call(req.body || {}, 'market');
    const email = hasEmail ? normalizeEmail(req.body.email) : req.user.email;
    const market = typeof req.body?.market === 'string' ? req.body.market.trim() : '';

    if (!name || name.length > 80) {
        return res.status(400).json({ message: 'Name is required and must be 80 characters or fewer.' });
    }

    if (hasEmail && !isValidEmail(email)) {
        return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    if (hasMarket && (
        req.user.role !== 'seller'
        || req.user.sellerApplication?.status !== 'approved'
    )) {
        return res.status(403).json({ message: 'Only approved sellers can update their shop market.' });
    }

    if (hasMarket && !SELLER_MARKETS.includes(market)) {
        return res.status(400).json({ message: 'Please select a supported market.' });
    }

    const emailChanged = hasEmail && email !== req.user.email;
    const cancelPendingEmail = hasEmail && !emailChanged && req.user.pendingEmail;

    try {
        if (emailChanged) {
            const existingUser = await Staff.findOne({
                _id: { $ne: req.user._id },
                $or: [{ email }, { pendingEmail: email }]
            }).select('_id');

            if (existingUser) {
                return res.status(409).json({ message: 'That email address is already in use.' });
            }

            const otp = crypto.randomInt(100000, 1000000).toString();
            if (process.env.NODE_ENV !== 'test') {
                await sendOTPEmail(email, otp);
            }
            req.user.pendingEmail = email;
            req.user.otp = otp;
            req.user.otpExpiry = Date.now() + PROFILE_OTP_TTL_MS;
        } else if (cancelPendingEmail) {
            req.user.pendingEmail = undefined;
            req.user.otp = null;
            req.user.otpExpiry = null;
        }

        req.user.name = name;
        if (hasMarket) req.user.sellerApplication.market = market;
        await req.user.save();

        return res.status(emailChanged ? 202 : 200).json({
            message: emailChanged
                ? 'A verification code has been sent to your new email address.'
                : 'Profile updated.',
            requiresEmailVerification: Boolean(emailChanged),
            email: req.user.email,
            pendingEmail: req.user.pendingEmail || '',
            user: {
                id: req.user._id,
                name: req.user.name,
                email: req.user.email,
                pendingEmail: req.user.pendingEmail || '',
                role: req.user.role,
                profilePhotoUrl: req.user.profilePhotoUrl || '',
                sellerApplication: req.user.sellerApplication || null
            }
        });
    } catch (error) {
        console.error('Could not update user profile:', error);
        return res.status(500).json({ message: 'Could not update your profile.' });
    }
};

exports.applyToBecomeSeller = async(req, res) => {
    const fields = ['shopName', 'block', 'zone', 'kakumaPart'];
    const application = {};

    for (const field of fields) {
        const value = typeof req.body[field] === 'string' ? req.body[field].trim() : '';
        if (!value || value.length > 100) {
            return res.status(400).json({
                message: `${field} is required and must be 100 characters or fewer.`
            });
        }
        application[field] = value;
    }

    const market = typeof req.body.market === 'string' ? req.body.market.trim() : '';
    if (!SELLER_MARKETS.includes(market)) {
        return res.status(400).json({ message: 'Please select a supported market.' });
    }
    application.market = market;

    if (req.user.role !== 'buyer') {
        return res.status(403).json({ message: 'Only buyer accounts can apply to become sellers.' });
    }

    if (!req.user.isVerified) {
        return res.status(403).json({ message: 'Verify your account before applying to become a seller.' });
    }

    if (req.user.sellerApplication?.status === 'pending') {
        return res.status(409).json({ message: 'Your seller application is already being reviewed.' });
    }

    if (req.user.sellerApplication?.status === 'approved') {
        return res.status(409).json({ message: 'Your seller application has already been approved.' });
    }

    try {
        req.user.sellerApplication = { ...application, status: 'pending', submittedAt: new Date() };
        await req.user.save();
        return res.status(201).json({
            message: 'Your seller application has been submitted for review.',
            sellerApplication: req.user.sellerApplication
        });
    } catch (error) {
        console.error('Could not submit seller application:', error);
        return res.status(500).json({ message: 'Could not submit your seller application.' });
    }
};

exports.listSellerApplications = async(req, res) => {
    try {
        const users = await Staff.find({ 'sellerApplication.status': 'pending' })
            .select('name email sellerApplication')
            .sort({ 'sellerApplication.submittedAt': 1 });
        return res.status(200).json({ applications: users });
    } catch (error) {
        console.error('Could not load seller applications:', error);
        return res.status(500).json({ message: 'Could not load seller applications.' });
    }
};

exports.listUsers = async(req, res) => {
    try {
        const users = await Staff.find({})
            .select('name email role isVerified createdAt sellerApplication')
            .sort({ createdAt: -1 })
            .lean();
        return res.status(200).json({ users });
    } catch (error) {
        console.error('Could not load users for admin:', error);
        return res.status(500).json({ message: 'Could not load users.' });
    }
};

exports.deleteUserAccount = async(req, res) => {
    const { userId } = req.params;

    if (!mongoose.isValidObjectId(userId)) {
        return res.status(400).json({ message: 'Invalid user ID.' });
    }

    if (String(req.user._id) === userId) {
        return res.status(409).json({ message: 'You cannot delete your own admin account.' });
    }

    try {
        const user = await Staff.findById(userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found.' });
        }
        if (user.role === 'admin') {
            return res.status(403).json({ message: 'Admin accounts cannot be deleted from this dashboard.' });
        }

        const products = await Product.find({ seller: user._id }).select('photoUrl').lean();
        const productDeletion = await Product.deleteMany({ seller: user._id });
        const userDeletion = await Staff.deleteOne({ _id: user._id, role: { $ne: 'admin' } });

        if (userDeletion.deletedCount !== 1) {
            return res.status(409).json({ message: 'The account could not be deleted. Refresh and try again.' });
        }

        const cleanupResults = await Promise.all([
            removeProfilePhoto(user.profilePhotoUrl),
            ...products.map((product) => removeProductPhoto(product.photoUrl))
        ]);
        const failedPhotoCleanupCount = cleanupResults.filter((removed) => !removed).length;
        const deletedProductCount = productDeletion.deletedCount || 0;

        return res.status(200).json({
            message: failedPhotoCleanupCount
                ? `User and ${deletedProductCount} shop listing(s) deleted. ${failedPhotoCleanupCount} uploaded photo(s) could not be removed.`
                : `User and ${deletedProductCount} shop listing(s) permanently deleted.`,
            deletedProductCount,
            failedPhotoCleanupCount
        });
    } catch (error) {
        console.error('Could not delete user account:', error);
        return res.status(500).json({ message: 'Could not permanently delete this user and their shop listings.' });
    }
};

exports.getAdminDashboardMetrics = async(req, res) => {
    try {
        const [metrics] = await Transaction.aggregate([
            { $match: { status: 'completed' } },
            {
                $group: {
                    _id: null,
                    completedPayments: { $sum: 1 },
                    grossSales: { $sum: { $ifNull: ['$amount', 0] } }
                }
            }
        ]);
        return res.status(200).json({
            completedPayments: metrics?.completedPayments || 0,
            grossSales: metrics?.grossSales || 0
        });
    } catch (error) {
        console.error('Could not load admin dashboard metrics:', error);
        return res.status(500).json({ message: 'Could not load dashboard metrics.' });
    }
};

exports.getSellerDashboardMetrics = async(req, res) => {
    const sellerId = req.user._id;
    const completedSellerTransactions = {
        status: 'completed',
        $or: [
            { 'products.seller': sellerId },
            { seller: sellerId }
        ]
    };

    try {
        const [orderSummary, salesByProduct] = await Promise.all([
            Transaction.aggregate([
                { $match: completedSellerTransactions },
                { $group: { _id: null, completedOrders: { $sum: 1 } } }
            ]),
            Transaction.aggregate([
                { $match: completedSellerTransactions },
                {
                    $project: {
                        items: {
                            $cond: [
                                { $gt: [{ $size: { $ifNull: ['$products', []] } }, 0] },
                                '$products',
                                [{
                                    product: '$product',
                                    productName: '$productName',
                                    seller: '$seller',
                                    amount: '$amount'
                                }]
                            ]
                        }
                    }
                },
                { $unwind: '$items' },
                { $match: { 'items.seller': sellerId } },
                {
                    $group: {
                        _id: {
                            productId: '$items.product',
                            productName: { $ifNull: ['$items.productName', 'Other products'] }
                        },
                        unitsSold: { $sum: { $ifNull: ['$items.quantity', 1] } },
                        sales: { $sum: { $ifNull: ['$items.amount', 0] } }
                    }
                },
                { $sort: { sales: -1, unitsSold: -1 } }
            ])
        ]);

        const products = salesByProduct.map((product) => ({
            productId: product._id.productId ? String(product._id.productId) : null,
            productName: product._id.productName,
            unitsSold: product.unitsSold,
            sales: product.sales
        }));

        return res.status(200).json({
            completedOrders: orderSummary[0]?.completedOrders || 0,
            unitsSold: products.reduce((total, product) => total + product.unitsSold, 0),
            grossSales: products.reduce((total, product) => total + product.sales, 0),
            salesByProduct: products
        });
    } catch (error) {
        console.error('Could not load seller dashboard metrics:', error);
        return res.status(500).json({ message: 'Could not load completed sales metrics.' });
    }
};

exports.updateProfilePhoto = async(req, res) => {
    if (!req.file) {
        return res.status(400).json({ message: 'Please choose a profile photo.' });
    }

    const oldPhotoUrl = req.user.profilePhotoUrl;
    req.user.profilePhotoUrl = `/uploads/profiles/${req.file.filename}`;

    try {
        await req.user.save();
        await removeProfilePhoto(oldPhotoUrl);
        return res.status(200).json({
            message: 'Profile photo updated.',
            profilePhotoUrl: req.user.profilePhotoUrl
        });
    } catch (error) {
        try {
            await fs.promises.unlink(req.file.path);
        } catch (cleanupError) {
            if (cleanupError.code !== 'ENOENT') {
                console.error('Could not clean up rejected profile photo:', cleanupError);
            }
        }
        console.error('Could not update profile photo:', error);
        return res.status(500).json({ message: 'Could not update your profile photo.' });
    }
};

exports.deleteProfilePhoto = async(req, res) => {
    const oldPhotoUrl = req.user.profilePhotoUrl;
    req.user.profilePhotoUrl = '';

    try {
        await req.user.save();
        await removeProfilePhoto(oldPhotoUrl);
        return res.status(200).json({
            message: 'Profile photo removed.',
            profilePhotoUrl: ''
        });
    } catch (error) {
        console.error('Could not remove profile photo:', error);
        return res.status(500).json({ message: 'Could not remove your profile photo.' });
    }
};
