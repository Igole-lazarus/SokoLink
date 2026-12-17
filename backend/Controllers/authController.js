const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Staff = require('../Models/Staff');
const getJwtSecret = require('../Utils/jwtSecret');
const { createOTPEmailContent } = require('../Utils/sendEmail');

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const RESET_CODE_TTL_MS = 15 * 60 * 1000; // 15 minutes

function getSokoLinkSender() {
  const sender = process.env.EMAIL_FROM?.trim() || process.env.EMAIL_USER?.trim();
  if (!sender || sender.includes('<')) {
    return sender;
  }

  return `"SokoLink" <${sender}>`;
}

// Optional mailer helper: uses HTTPS APIs first (avoids Render SMTP blocks) and never blocks requests
async function trySendEmail(mailOptions) {
  try {
    const brevoApiKey = process.env.BREVO_API_KEY?.trim();
    if (brevoApiKey) {
      const senderEmail =
        process.env.EMAIL_FROM?.trim() ||
        process.env.EMAIL_USER?.trim() ||
        'sokolink88@gmail.com';
      const recipients = (Array.isArray(mailOptions.to) ? mailOptions.to : [mailOptions.to]).map(
        (email) => ({ email: String(email).trim() })
      );

      const payload = {
        sender: { name: 'SokoLink', email: senderEmail },
        to: recipients,
        subject: mailOptions.subject,
        textContent: mailOptions.text,
      };

      if (mailOptions.html) {
        payload.htmlContent = mailOptions.html;
      }

      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'api-key': brevoApiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        console.error('[Email] Brevo API error:', response.status, errorBody);
      }
      return;
    }

    if (process.env.RESEND_API_KEY) {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: mailOptions.from || 'SokoLink <onboarding@resend.dev>',
          to: Array.isArray(mailOptions.to) ? mailOptions.to : [mailOptions.to],
          subject: mailOptions.subject,
          text: mailOptions.text,
          html: mailOptions.html,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        console.error('[Email] Resend API error:', response.status, errorBody);
      }
      return;
    }

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      console.warn('[Email] Skipped sending: set BREVO_API_KEY, RESEND_API_KEY, or EMAIL_USER/EMAIL_PASS');
      return;
    }

    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });
    await transporter.sendMail(mailOptions);
  } catch (err) {
    console.error('[Email] Non-blocking send error:', err.message);
  }
}

function issueAuthToken(res, req, user) {
  const token = jwt.sign(
    { id: user._id.toString(), role: user.role || 'buyer' },
    getJwtSecret(),
    { expiresIn: '7d' }
  );

  if (req.session) {
    req.session.userId = user._id.toString();
  }

  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'none',
    secure: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return token;
}

const registerStaff = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await Staff.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: 'Email is already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const otpCode = String(crypto.randomInt(100000, 999999));

    const user = await Staff.create({
      name: name || normalizedEmail.split('@')[0],
      email: normalizedEmail,
      password: hashedPassword,
      role: 'buyer',
      otp: otpCode,
      otpExpiry: new Date(Date.now() + OTP_TTL_MS),
      isVerified: false,
    });

    // Fire-and-forget so mail timeouts on Render do not fail registration
    void trySendEmail({
      from: getSokoLinkSender(),
      to: user.email,
      ...createOTPEmailContent(otpCode),
    });

    return res.status(201).json({
      message: 'Registration successful',
      requiresOTP: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role || 'buyer',
      },
    });
  } catch (error) {
    console.error('Error in registerStaff:', error);
    return res.status(500).json({ message: 'Server error during registration' });
  }
};

const loginStaff = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await Staff.findOne({ email: normalizedEmail });

    if (!user || !user.password) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const otpCode = String(crypto.randomInt(100000, 999999));
    user.otp = otpCode;
    user.otpExpiry = new Date(Date.now() + OTP_TTL_MS);
    await user.save();

    void trySendEmail({
      from: getSokoLinkSender(),
      to: user.email,
      ...createOTPEmailContent(otpCode, {
        instruction: 'Enter the code below to finish signing in to your SokoLink account.',
      }),
    });

    return res.status(200).json({
      message: 'OTP sent to your email',
      requiresOTP: true,
      email: user.email,
    });
  } catch (error) {
    console.error('Error in login route:', error);
    return res.status(500).json({ message: 'Server error during login' });
  }
};

const resendOTP = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await Staff.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(404).json({ message: 'Account not found' });
    }

    const otpCode = String(crypto.randomInt(100000, 999999));
    user.otp = otpCode;
    user.otpExpiry = new Date(Date.now() + OTP_TTL_MS);
    await user.save();

    void trySendEmail({
      from: getSokoLinkSender(),
      to: user.email,
      ...createOTPEmailContent(otpCode),
    });

    return res.status(200).json({
      message: 'A new verification code has been sent to your email',
      requiresOTP: true,
      email: user.email,
    });
  } catch (error) {
    console.error('Error in resendOTP:', error);
    return res.status(500).json({ message: 'Server error resending verification code' });
  }
};

const verifyOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ message: 'Email and OTP are required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedOtp = String(otp).replace(/\s+/g, '');
    const user = await Staff.findOne({ email: normalizedEmail });

    if (!user || !user.otp || String(user.otp).trim() !== normalizedOtp) {
      return res.status(400).json({ message: 'Invalid verification code' });
    }

    if (!user.otpExpiry || new Date(user.otpExpiry).getTime() <= Date.now()) {
      return res.status(400).json({ message: 'Verification code has expired. Please request a new code.' });
    }

    user.isVerified = true;
    user.otp = null;
    user.otpExpiry = null;
    await user.save();

    const token = issueAuthToken(res, req, user);

    return res.status(200).json({
      message: 'Account verified successfully',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role || 'buyer',
      },
    });
  } catch (error) {
    console.error('Error in verifyOTP:', error);
    return res.status(500).json({ message: 'Server error during OTP verification' });
  }
};

const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await Staff.findOne({ email: normalizedEmail });

    if (user) {
      const resetPin = String(crypto.randomInt(100000, 999999));
      user.resetCode = resetPin;
      user.resetCodeExpires = new Date(Date.now() + RESET_CODE_TTL_MS);
      await user.save();

      void trySendEmail({
        from: getSokoLinkSender(),
        to: user.email,
        ...createOTPEmailContent(resetPin, {
          expiresInMinutes: RESET_CODE_TTL_MS / (60 * 1000),
          subject: 'Your SokoLink password reset code',
          heading: 'Password reset code',
          instruction: 'Enter the code below to reset your SokoLink password.',
          codeLabel: 'password reset code',
        }),
      });
    }

    return res.status(200).json({
      message: 'If an account exists for that email, a password reset code has been sent',
    });
  } catch (error) {
    console.error('Error in forgotPassword:', error);
    return res.status(500).json({ message: 'Server error during password reset request' });
  }
};

const resetPassword = async (req, res) => {
  try {
    const { email, code, pin, otp, token, password } = req.body;
    const rawCode = code ?? pin ?? otp ?? token;

    if (!rawCode || !password) {
      return res.status(400).json({ message: 'Reset code and new password are required' });
    }

    const normalizedCode = String(rawCode).replace(/\s+/g, '');
    const query = {
      resetCode: normalizedCode,
      resetCodeExpires: { $gt: new Date() },
    };

    if (email) {
      query.email = String(email).trim().toLowerCase();
    }

    const user = await Staff.findOne(query);

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired password reset code' });
    }

    user.password = await bcrypt.hash(password, 10);
    user.resetCode = undefined;
    user.resetCodeExpires = undefined;
    await user.save();

    return res.status(200).json({ message: 'Password has been reset successfully' });
  } catch (error) {
    console.error('Error in resetPassword:', error);
    return res.status(500).json({ message: 'Server error during password reset' });
  }
};

const approveBuyerToSeller = async (req, res) => {
  try {
    const { userId } = req.params;
    const updatedUser = await Staff.findByIdAndUpdate(
      userId,
      {
        role: 'seller',
        'sellerApplication.status': 'approved',
      },
      { new: true, runValidators: true }
    );

    if (!updatedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.status(200).json({
      message: 'User approved as seller',
      user: updatedUser,
    });
  } catch (error) {
    console.error('Error in approveBuyerToSeller:', error);
    return res.status(500).json({ message: 'Server error approving seller application' });
  }
};

module.exports = {
  registerStaff,
  loginStaff,
  resendOTP,
  verifyOTP,
  forgotPassword,
  resetPassword,
  approveBuyerToSeller,
};