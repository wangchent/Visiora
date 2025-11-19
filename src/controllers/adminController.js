import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { verifyTwoFactorToken } from "../utils/twoFactor.js";
import {
  sanitizeEmail,
  sanitizePassword,
  sanitizeToken,
  sanitizeOptionalString,
  sanitizeObjectId,
} from "../utils/sanitizer.js";
import logger from "../utils/logger.js";

export const loginAdmin = async (req, res) => {
  try {
    const email = sanitizeEmail(req.body.email);
    const password = sanitizePassword(req.body.password);
    const twoFactorToken = sanitizeToken(req.body.twoFactorToken || "", {
      maxLength: 6,
    });

    if (!email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    if (user.role !== "admin") {
      return res.status(401).json({ message: "User not authorised" });
    }

    if (user.twoFactorEnabled) {
      const validTwoFactor = verifyTwoFactorToken(
        user.twoFactorSecret,
        twoFactorToken
      );

      if (!validTwoFactor) {
        return res.status(403).json({
          message: "Authenticator code required for admin access.",
          requireTwoFactor: true,
        });
      }
    }

    const tokenPayload = {
      id: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
    };

    const token = jwt.sign(tokenPayload, process.env.JWT_SECRET, {
      expiresIn: "1h",
    });

    res
      .cookie("Wangchen_token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "Strict",
        maxAge: 60 * 60 * 1000,
      })
      .status(200)
      .json({ message: "Login successful." });
  } catch (err) {
    logger.error("Admin Login Error", { err });
    res.status(500).json({ message: "Server error" });
  }
};

export const getAllUsers = async (req, res) => {
  try {
    const search = sanitizeOptionalString(req.query.search, { maxLength: 60 });

    const filters = search
      ? {
          $or: [
            { name: { $regex: search, $options: "i" } },
            { email: { $regex: search, $options: "i" } },
          ],
        }
      : {};

    const [users, totalUsers, activeUsers] = await Promise.all([
      User.find(filters)
        .select("-password -twoFactorSecret -twoFactorTempSecret")
        .sort({ createdAt: -1 }),
      User.countDocuments(),
      User.countDocuments({ role: "user" }),
    ]);

    res.json({
      users,
      totalUsers,
      activeUsers,
    });
  } catch (err) {
    logger.error("Fetch Users Error", { err });
    res.status(500).json({ message: "Unable to fetch users" });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const id = sanitizeObjectId(req.params.id);

    if (!id) {
      return res.status(400).json({ message: "User ID is required" });
    }

    if (req.user.id === id) {
      return res.status(400).json({ message: "You cannot delete yourself" });
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (user.role === "admin") {
      return res.status(403).json({ message: "Cannot delete admin accounts" });
    }

    await user.deleteOne();

    res.json({ message: "User deleted successfully" });
  } catch (err) {
    logger.error("Delete User Error", { err });
    res.status(500).json({ message: "Unable to delete user" });
  }
};
