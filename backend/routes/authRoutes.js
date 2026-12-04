const express = require('express');
const router = express.Router();
const {
    registerStaff,
    loginStaff,
    verifyOTP,
    forgotPassword,
    resetPassword,
    approveBuyerToSeller
} = require('../Controllers/authController');
const {
    getProfile,
    updateProfile,
    updateProfilePhoto,
    deleteProfilePhoto,
    applyToBecomeSeller,
    listSellerApplications,
    listUsers,
    deleteUserAccount,
    getAdminDashboardMetrics,
    getSellerDashboardMetrics
} = require('../Controllers/profileController');
const { protect, authorize } = require('../Middleware/authMiddleware');
const uploadProfilePhoto = require('../Middleware/profilePhotoUpload');

// POST /api/auth/register
router.post('/register', registerStaff);

// POST /api/auth/login
router.post('/login', loginStaff);

// POST /api/auth/verify-otp
router.post('/verify-otp', verifyOTP);

// POST /api/auth/forgot-password
router.post('/forgot-password', forgotPassword);

// POST /api/auth/reset-password
router.post('/reset-password', resetPassword);

// GET /api/auth/me
router.get('/me', protect, getProfile);
router.patch('/profile', protect, updateProfile);

// Seller application and admin review
router.post('/seller-application', protect, applyToBecomeSeller);
router.get('/seller-applications', protect, authorize('admin'), listSellerApplications);
router.post('/seller-applications/:userId/approve', protect, authorize('admin'), approveBuyerToSeller);
router.get('/users', protect, authorize('admin'), listUsers);
router.delete('/users/:userId', protect, authorize('admin'), deleteUserAccount);
router.get('/admin-metrics', protect, authorize('admin'), getAdminDashboardMetrics);
router.get('/seller-metrics', protect, authorize('seller'), getSellerDashboardMetrics);

// POST /api/auth/profile-photo
router.post('/profile-photo', protect, uploadProfilePhoto, updateProfilePhoto);

// DELETE /api/auth/profile-photo
router.delete('/profile-photo', protect, deleteProfilePhoto);

module.exports = router;