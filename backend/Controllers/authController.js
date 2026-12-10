const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Staff = require('../Models/Staff');
const getJwtSecret = require('../Utils/jwtSecret');

// Safely attempt email without blocking or crashing login when SMTP times out on Render
async function sendEmailNonBlocking(sendFn) {
  if (typeof sendFn !== 'function') return;
  try {
    await sendFn();
  } catch (err) {
    console.error('[Email] Non-blocking send failed:', err.message);
  }
}

const login = async (req, res) => {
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

    const token = jwt.sign(
      { id: user._id.toString(), role: user.role || 'user' },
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

    return res.status(200).json({
      message: 'Login successful',
      token,
      requiresOTP: false,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role || 'user',
      },
    });
  } catch (error) {
    console.error('Error in login route:', error);
    return res.status(500).json({ message: 'Server error during login' });
  }
};

module.exports = {
  login,
  loginUser: login,
  sendEmailNonBlocking,
};