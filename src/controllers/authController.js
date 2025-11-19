import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import QRCode from "qrcode";
import { validateEmailAddress } from "../utils/emailValidator.js";
import User from "../models/User.js";
import cloudinary from "../config/cloudinary.js";
import sendEmail from "../config/mailer.js";
import {
  generateTwoFactorSecret,
  verifyTwoFactorToken,
} from "../utils/twoFactor.js";
import logger from "../utils/logger.js";
import {
  sanitizeString,
  sanitizeOptionalString,
  sanitizeEmail,
  sanitizePassword,
  sanitizeToken,
} from "../utils/sanitizer.js";
import { encryptText, decryptText } from "../utils/encryption.js";

const PASSWORD_RESET_OTP_EXPIRY_MINUTES = 10;

const createOtp = () =>
  Math.floor(100000 + Math.random() * 900000)
    .toString()
    .padStart(6, "0");

const emailValidationMessage = ({ reason, suggestion }) => {
  if (reason === "typo" && suggestion) {
    return `Did you mean ${suggestion}? Please correct your email address.`;
  }
  if (reason === "disposable") {
    return "Disposable email addresses are not allowed. Please use your real inbox.";
  }
  if (reason === "mx") {
    return "We couldn't find a valid mail server for that address. Please enter a valid email.";
  }
  if (reason === "smtp") {
    return "We were unable to reach that email inbox. Please double-check or use another email.";
  }
  return "Please enter a valid email address.";
};

const encryptSecretField = (value) => (value ? encryptText(value) : "");

const decryptSecretField = (value, context) => {
  if (!value) {
    return { secret: "", encrypted: false };
  }
  try {
    return { secret: decryptText(value), encrypted: true };
  } catch (err) {
    logger.warn("Failed to decrypt sensitive field", { context, err });
    return { secret: value, encrypted: false };
  }
};

export const signupUser = async (req, res) => {
  try {
    const rawName = sanitizeString(req.body.name, { maxLength: 60 });
    const rawEmail = sanitizeEmail(req.body.email);
    const password = sanitizePassword(req.body.password);
    const confirmPassword = sanitizePassword(req.body.confirmPassword);

    if (!rawName || !rawEmail || !password || !confirmPassword) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ message: "Passwords do not match" });
    }

    const validationResult = await validateEmailAddress(rawEmail);

    if (!validationResult.valid) {
      const message = emailValidationMessage(validationResult);
      return res.status(400).json({ message });
    }

    const existing = await User.findOne({ email: rawEmail });
    if (existing) {
      return res.status(400).json({ message: "Email already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new User({
      name: rawName,
      email: rawEmail,
      password: hashedPassword,
      isEmailVerified: true,
    });

    await newUser.save();

    res.status(201).json({
      message: "Signup successful! You can now log in.",
    });
  } catch (err) {
    logger.error("Signup Error", { err });
    res.status(500).json({ message: "Server error" });
  }
};

export const loginUser = async (req, res) => {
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

    if (user.twoFactorEnabled) {
      const { secret: decryptedSecret, encrypted } = decryptSecretField(
        user.twoFactorSecret,
        `twoFactorSecret:user:${user._id}`
      );

      if (!decryptedSecret) {
        return res.status(500).json({
          message: "Authenticator setup is invalid. Please reconfigure 2FA.",
        });
      }

      if (!encrypted) {
        user.twoFactorSecret = encryptSecretField(decryptedSecret);
        await user.save();
      }

      const validTwoFactor = verifyTwoFactorToken(
        decryptedSecret,
        twoFactorToken
      );

      if (!validTwoFactor) {
        return res.status(403).json({
          message: "Enter the 6-digit code from your authenticator app.",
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
    logger.error("Login Error", { err });
    res.status(500).json({ message: "Server error" });
  }
};

export const getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select(
      "-password -twoFactorSecret -twoFactorTempSecret"
    );

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json(user);
  } catch (err) {
    logger.error("Current User Error", { err });
    res.status(500).json({ message: "Server error" });
  }
};

const uploadAvatar = async (file) => {
  const base64 = file.buffer.toString("base64");
  const dataURI = `data:${file.mimetype};base64,${base64}`;

  return cloudinary.uploader.upload(dataURI, {
    folder: "visiora/avatars",
    transformation: [{ width: 400, height: 400, crop: "fill", gravity: "face" }],
  });
};

export const updateProfile = async (req, res) => {
  try {
    const currentUser = await User.findById(req.user.id);

    if (!currentUser) {
      return res.status(404).json({ message: "User not found" });
    }

    let finalName = sanitizeOptionalString(req.body.name, { maxLength: 60 });

    if (req.body.firstName || req.body.lastName) {
      const first = sanitizeOptionalString(req.body.firstName, {
        maxLength: 40,
      });
      const last = sanitizeOptionalString(req.body.lastName, { maxLength: 40 });
      finalName = sanitizeOptionalString(`${first} ${last}`.trim(), {
        maxLength: 60,
      });
    }

    if (finalName) {
      currentUser.name = finalName;
    }

    const avatarUrl = sanitizeOptionalString(req.body.avatarUrl, {
      maxLength: 500,
    });
    if (avatarUrl) {
      currentUser.avatarUrl = avatarUrl;
    }

    if (req.file) {
      const uploaded = await uploadAvatar(req.file);
      currentUser.avatarUrl = uploaded.secure_url;
    }

    await currentUser.save();

    const sanitized = currentUser.toObject();
    delete sanitized.password;
    delete sanitized.twoFactorSecret;
    delete sanitized.twoFactorTempSecret;

    res.json(sanitized);
  } catch (err) {
    logger.error("Update Profile Error", { err });
    res.status(500).json({ message: "Unable to update profile" });
  }
};

export const logoutUser = (_req, res) => {
  res
    .clearCookie("Wangchen_token")
    .status(200)
    .json({ message: "Logged out successfully" });
};

export const initiateTwoFactorSetup = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (user.twoFactorEnabled) {
      return res
        .status(400)
        .json({ message: "Disable 2FA before generating a new code." });
    }

    const secret = generateTwoFactorSecret(user.email);
    user.twoFactorTempSecret = encryptSecretField(secret.base32);
    await user.save();

    const qrCodeDataURL = await QRCode.toDataURL(secret.otpauth_url);

    res.json({
      base32: secret.base32,
      otpauthUrl: secret.otpauth_url,
      qrCodeDataURL,
    });
  } catch (err) {
    logger.error("2FA Setup Error", { err });
    res.status(500).json({ message: "Unable to start 2FA setup" });
  }
};

export const verifyTwoFactorSetup = async (req, res) => {
  try {
    const token = sanitizeToken(req.body.token || "", { maxLength: 6 });

    if (!token) {
      return res.status(400).json({ message: "Authenticator code is required" });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (!user.twoFactorTempSecret) {
      return res.status(400).json({ message: "No pending 2FA setup found" });
    }

    const { secret: tempSecret } = decryptSecretField(
      user.twoFactorTempSecret,
      `twoFactorTempSecret:user:${user._id}`
    );

    if (!tempSecret) {
      return res
        .status(400)
        .json({ message: "2FA setup expired. Please start again." });
    }

    const isValid = verifyTwoFactorToken(tempSecret, token);

    if (!isValid) {
      return res.status(400).json({ message: "Invalid authenticator code" });
    }

    user.twoFactorSecret = encryptSecretField(tempSecret);
    user.twoFactorTempSecret = undefined;
    user.twoFactorEnabled = true;
    await user.save();

    res.json({ message: "Two-factor authentication enabled." });
  } catch (err) {
    logger.error("2FA Verify Error", { err });
    res.status(500).json({ message: "Unable to verify 2FA setup" });
  }
};

export const disableTwoFactor = async (req, res) => {
  try {
    const token = sanitizeToken(req.body.token || "", { maxLength: 6 });
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (!user.twoFactorEnabled || !user.twoFactorSecret) {
      return res.status(400).json({ message: "2FA is not enabled" });
    }

    const { secret: decryptedSecret, encrypted } = decryptSecretField(
      user.twoFactorSecret,
      `twoFactorSecret:disable:user:${user._id}`
    );

    if (!decryptedSecret) {
      return res
        .status(400)
        .json({ message: "Unable to validate 2FA secret. Please reconfigure." });
    }

    if (!encrypted) {
      user.twoFactorSecret = encryptSecretField(decryptedSecret);
      await user.save();
    }

    if (!verifyTwoFactorToken(decryptedSecret, token)) {
      return res
        .status(400)
        .json({ message: "Invalid authenticator code provided" });
    }

    user.twoFactorEnabled = false;
    user.twoFactorSecret = undefined;
    user.twoFactorTempSecret = undefined;
    await user.save();

    res.json({ message: "Two-factor authentication disabled." });
  } catch (err) {
    logger.error("2FA Disable Error", { err });
    res.status(500).json({ message: "Unable to disable 2FA" });
  }
};

export const requestPasswordResetOtp = async (req, res) => {
  try {
    const email = sanitizeEmail(req.body.email);

    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(200).json({
        message: "If the email exists, an OTP has been sent.",
      });
    }

    const otp = createOtp();
    user.resetOtp = await bcrypt.hash(otp, 10);
    user.resetOtpExpires = new Date(
      Date.now() + PASSWORD_RESET_OTP_EXPIRY_MINUTES * 60000
    );
    await user.save();

    await sendEmail({
      to: user.email,
      subject: "Visiora Password Reset OTP",
      text: `Your Visiora OTP is ${otp}. It expires in ${PASSWORD_RESET_OTP_EXPIRY_MINUTES} minutes.`,
      html: `<p>Your password reset OTP is <strong>${otp}</strong>. It expires in ${PASSWORD_RESET_OTP_EXPIRY_MINUTES} minutes.</p>`,
    });

    res.json({
      message: "OTP sent. Please check your email inbox (and spam).",
    });
  } catch (err) {
    logger.error("Request Password OTP Error", { err });
    res.status(500).json({ message: "Unable to send OTP right now" });
  }
};

export const resetPasswordWithOtp = async (req, res) => {
  try {
    const email = sanitizeEmail(req.body.email);
    const otp = sanitizeToken(req.body.otp || "", { maxLength: 6 });
    const newPassword = sanitizePassword(req.body.newPassword);
    const confirmPassword = sanitizePassword(req.body.confirmPassword);

    if (!email || !otp || !newPassword || !confirmPassword) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: "Passwords do not match" });
    }

    const user = await User.findOne({ email });

    if (
      !user ||
      !user.resetOtp ||
      !user.resetOtpExpires ||
      user.resetOtpExpires < new Date()
    ) {
      return res
        .status(400)
        .json({ message: "Invalid or expired OTP. Request a new one." });
    }

    const isMatch = await bcrypt.compare(otp, user.resetOtp);

    if (!isMatch) {
      return res.status(400).json({ message: "Invalid OTP provided" });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetOtp = undefined;
    user.resetOtpExpires = undefined;
    await user.save();

    res.json({ message: "Password reset successfully. Please login." });
  } catch (err) {
    logger.error("Reset Password Error", { err });
    res.status(500).json({ message: "Unable to reset password right now" });
  }
};
