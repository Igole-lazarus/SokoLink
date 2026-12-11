// models/Staff.js
const mongoose = require('mongoose');

const sellerApplicationSchema = new mongoose.Schema({
    shopName: { type: String, required: true, trim: true, maxlength: 100 },
    block: { type: String, required: true, trim: true, maxlength: 100 },
    zone: { type: String, required: true, trim: true, maxlength: 100 },
    kakumaPart: { type: String, required: true, trim: true, maxlength: 100 },
    market: { type: String, trim: true, default: '' },
    status: {
        type: String,
        enum: ['pending', 'approved', 'rejected'],
        default: 'pending'
    },
    submittedAt: { type: Date, default: Date.now }
}, { _id: false });

const staffSchema = new mongoose.Schema({
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        trim: true
    },
    pendingEmail: {
        type: String,
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: true
    },
    googleId: {
        type: String,
        unique: true,
        sparse: true
    },
    facebookId: {
        type: String,
        unique: true,
        sparse: true
    },
    name: {
        type: String,
        default: 'New User',
        trim: true
    },
    profilePhotoUrl: {
        type: String,
        default: ''
    },
    sellerApplication: {
        type: sellerApplicationSchema,
        default: undefined
    },
    department: {
        type: String,
        default: 'Unassigned'
    },
    role: {
        type: String,
        // Enforce the supported account roles.
        enum: {
            values: ['admin', 'seller', 'buyer'],
            message: '{VALUE} is not a valid role'
        },
        default: 'buyer' // Least privilege principle
    },
    checkedIn: {
        type: Boolean,
        default: false
    },
    otp: {
        type: String,
        default: null
    },
    otpExpiry: {
        type: Date,
        default: null
    },
    resetCode: {
        type: String,
        default: null
    },
    resetCodeExpires: {
        type: Date,
        default: null
    },
    isVerified: {
        type: Boolean,
        default: false
    }
}, { timestamps: true });

module.exports = mongoose.model('Staff', staffSchema);