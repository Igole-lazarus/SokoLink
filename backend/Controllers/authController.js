// controllers/authController.js
const crypto = require('crypto');
const Staff = require('../Models/Staff');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const sendOTPEmail = require('../Utils/sendEmail');
const getJwtSecret = require('../Utils/jwtSecret');

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const ALLOWED_ROLES = ['admin', 'seller', 'buyer'];

const generateOTP = () => crypto.randomInt(100000, 1000000).toString();
const normalizeEmail = (email) => String(email || '').trim().toLowerCase();
const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());

const issueOTP = (record) => {
  const otp = generateOTP();
  record.otp = otp;
  record.otpExpiry = Date.now() + OTP_TTL_MS;
  return otp;
};

// Registration Controller
exports.registerStaff = async (req, res) => {
  try {
    const { password, name } = req.body;
    const email = normalizeEmail(req.body.email);

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }

    const userExists = await Staff.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newStaff = new Staff({
      email,
      password: hashedPassword,
      name: String(name || '').trim() || 'New User',
      department: 'Data Annotation',
      role: 'buyer',
      isVerified: false,
    });

    const otp = issueOTP(newStaff);
    await newStaff.save();

    if (process.env.NODE_ENV !== 'test') {
      await sendOTPEmail(email, otp);
    }

    return res.status(201).json({
      message: 'Registration successful. Please verify your OTP.',
      requiresOTP: true,
      email: newStaff.email,
    });
  } catch (error) {
    console.error('Error in register route:', error);
    return res.status(500).json({ message: 'Server error during registration' });
  }
};

// Login Controller
exports.loginStaff = async (req, res) => {
  try {
    const { password } = req.body;
    const email = normalizeEmail(req.body.email);

    if (!email || !password) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const staff = await Staff.findOne({ email });
    if (!staff) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, staff.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (!ALLOWED_ROLES.includes(staff.role)) {
      staff.role = 'buyer';
    }

    const otp = issueOTP(staff);
    await staff.save();

    if (process.env.NODE_ENV !== 'test') {
      await sendOTPEmail(staff.email, otp);
    }

    return res.status(200).json({
      message: 'Credentials valid. OTP sent to email.',
      requiresOTP: true,
      email: staff.email,
    });
  } catch (error) {
    console.error('Error in login route:', error);
    return res.status(500).json({ message: 'Server error during login' });
  }
};

// OTP Verification Controller
exports.verifyOTP = async (req, res) => {
  try {
    const otp = String(req.body.otp || '').trim();
    const email = normalizeEmail(req.body.email);

    if (!email || !otp) {
      return res.status(400).json({ error: 'Email and OTP are required' });
    }

    const staff = await Staff.findOne({ email }) || await Staff.findOne({ pendingEmail: email });

    if (!staff || !staff.otp || staff.otp !== otp) {
      return res.status(400).json({ error: 'Invalid OTP' });
    }

    if (!staff.otpExpiry || staff.otpExpiry < Date.now()) {
      return res.status(400).json({ error: 'OTP has expired' });
    }

    if (normalizeEmail(staff.pendingEmail) === email) {
      staff.email = email;
      staff.pendingEmail = undefined;
    }

    staff.otp = null;
    staff.otpExpiry = null;
    staff.isVerified = true;
    await staff.save();

    if (req.session) {
      req.session.userId = staff._id.toString();
    }

    const token = jwt.sign(
      { id: staff._id, role: staff.role },
      getJwtSecret(),
      { expiresIn: '1d' }
    );

    return res.status(200).json({
      message: 'Authentication successful',
      token,
      user: {
        id: staff._id,
        email: staff.email,
        name: staff.name,
        role: staff.role,
        sellerApplication: staff.sellerApplication || null,
      },
    });
  } catch (error) {
    console.error('Error in verify route:', error);
    if (error.code === 11000) {
      return res.status(409).json({ error: 'That email address is already in use.' });
    }
    return res.status(500).json({ error: 'Server error during verification' });
  }
};

exports.approveBuyerToSeller = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }

    const staff = await Staff.findById(userId);
    if (!staff) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (staff.role !== 'buyer') {
      return res.status(409).json({ message: 'Only buyer accounts can be verified as sellers' });
    }

    if (!staff.isVerified) {
      return res.status(409).json({ message: 'The buyer must verify their email before seller approval' });
    }

    if (staff.sellerApplication?.status !== 'pending') {
      return res.status(409).json({ message: 'This buyer has no pending seller application' });
    }

    staff.role = 'seller';
    staff.sellerApplication.status = 'approved';
    await staff.save();

    return res.status(200).json({
      message: 'Buyer verified as seller successfully',
      user: {
        _id: staff._id,
        name: staff.name,
        email: staff.email,
        role: staff.role,
        sellerApplication: staff.sellerApplication,
        createdAt: staff.createdAt,
        isVerified: staff.isVerified,
      },
    });
  } catch (error) {
    console.error('Error approving buyer as seller:', error);
    return res.status(500).json({ message: 'Could not verify this buyer as a seller' });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);

    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const staff = await Staff.findOne({ email });

    if (!staff) {
      return res.status(200).json({
        message: 'If an account exists for this email, a reset code has been sent.',
      });
    }

    const otp = issueOTP(staff);
    await staff.save();

    if (process.env.NODE_ENV !== 'test') {
      await sendOTPEmail(staff.email, otp);
    }

    return res.status(200).json({
      message: 'If an account exists for this email, a reset code has been sent.',
      email: staff.email,
    });
  } catch (error) {
    console.error('Error in forgot password route:', error);
    return res.status(500).json({ message: 'Server error while processing password reset request' });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { email, otp, password, confirmPassword } = req.body;
    const normalizedEmail = normalizeEmail(email);
    const trimmedOtp = String(otp || '').trim();

    if (!normalizedEmail || !isValidEmail(normalizedEmail)) {
      return res.status(400).json({ message: 'Please provide a valid email address.' });
    }

    if (!trimmedOtp || trimmedOtp.length !== 6) {
      return res.status(400).json({ message: 'Please enter the 6-digit reset code.' });
    }

    if (!password || password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    const staff = await Staff.findOne({ email: normalizedEmail });

    if (!staff) {
      return res.status(400).json({ message: 'We could not find an account with that email.' });
    }

    if (!staff.otp || staff.otp !== trimmedOtp) {
      return res.status(400).json({ message: 'The reset code is invalid.' });
    }

    if (!staff.otpExpiry || staff.otpExpiry < Date.now()) {
      return res.status(400).json({ message: 'The reset code has expired. Please request a new one.' });
    }

    const salt = await bcrypt.genSalt(10);
    staff.password = await bcrypt.hash(password, salt);
    staff.otp = null;
    staff.otpExpiry = null;
    await staff.save();

    return res.status(200).json({
      message: 'Password reset successful. Please log in with your new password.',
    });
  } catch (error) {
    console.error('Error in reset password route:', error);
    return res.status(500).json({ message: 'Server error while resetting password' });
  }
};