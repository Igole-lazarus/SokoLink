import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js"; // Adjust path to match your project

// Helper: sends email without crashing or blocking login if SMTP times out on Render
async function sendEmailSafe(mailOptions, transporter) {
  if (!transporter) return;
  try {
    await transporter.sendMail(mailOptions);
  } catch (mailErr) {
    console.error("Email send failed (non-blocking):", mailErr.message);
  }
}

export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user || !user.password) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = jwt.sign(
      { id: user._id, role: user.role || "user" },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.cookie("token", token, {
      httpOnly: true,
      sameSite: "none",
      secure: true,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    // Optional: if your app uses OTP verification, generate OTP here and
    // trigger email safely without letting SMTP ETIMEDOUT kill the response
    const requiresOTP = Boolean(user.requiresOTP);

    if (requiresOTP && typeof globalThis.mailTransporter !== "undefined") {
      void sendEmailSafe(
        {
          from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
          to: user.email,
          subject: "Your SokoLink Verification Code",
          text: `Your verification code is: ${user.otp || ""}`,
        },
        globalThis.mailTransporter
      );
    }

    return res.status(200).json({
      message: "Login successful",
      token,
      requiresOTP,
      user: {
        id: user._id,
        email: user.email,
        role: user.role || "user",
      },
    });
  } catch (err) {
    console.error("Error in login route:", err);
    return res.status(500).json({ message: "Server error during login" });
  }
};