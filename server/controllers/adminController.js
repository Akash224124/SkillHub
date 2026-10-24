const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// Admin Login
const adminLogin = async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        message: "Admin name, email and password are required.",
      });
    }
    if (!process.env.JWT_SECRET) {
      console.error("Admin login is unavailable because JWT_SECRET is not configured.");
      return res.status(500).json({
        message: "Admin login is temporarily unavailable.",
      });
    }

    const admin = await User.findOne({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role: "admin",
    });

    if (!admin) {
      return res.status(401).json({
        message: "Invalid admin name, email or password.",
      });
    }

    // Check password
    const isMatch = await bcrypt.compare(password, admin.password);

    if (!isMatch) {
      return res.status(401).json({
        message: "Invalid admin name, email or password.",
      });
    }

    // Create admin JWT
    const token = jwt.sign(
      {
        userId: admin._id,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1d",
      }
    );

    res.status(200).json({
      message: "Admin login successful.",
      token,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      },
    });
  } catch (error) {
    console.error("Admin login error:", error);

    res.status(500).json({
      message: "Admin login is temporarily unavailable.",
    });
  }
};

module.exports = {
  adminLogin,
};