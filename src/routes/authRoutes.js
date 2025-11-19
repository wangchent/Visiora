import express from "express";
import multer from "multer";
import {
  signupUser,
  loginUser,
  getCurrentUser,
  updateProfile,
  logoutUser,
  requestPasswordResetOtp,
  resetPasswordWithOtp,
  initiateTwoFactorSetup,
  verifyTwoFactorSetup,
  disableTwoFactor,
} from "../controllers/authController.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const avatarUpload = upload.single("avatar");

const handleAvatarUpload = (req, res, next) => {
  avatarUpload(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res
          .status(400)
          .json({ message: "Avatar must be smaller than 5MB" });
      }
      return res.status(400).json({ message: err.message });
    }
    if (err) {
      return res.status(500).json({ message: "Unable to process image" });
    }
    next();
  });
};

router.post("/signup", signupUser);
router.post("/login", loginUser);
router.get("/me", authMiddleware, getCurrentUser);
router.put("/me", authMiddleware, handleAvatarUpload, updateProfile);
router.post("/logout", logoutUser);
router.post("/password/forgot", requestPasswordResetOtp);
router.post("/password/reset", resetPasswordWithOtp);
router.post("/2fa/setup", authMiddleware, initiateTwoFactorSetup);
router.post("/2fa/verify", authMiddleware, verifyTwoFactorSetup);
router.post("/2fa/disable", authMiddleware, disableTwoFactor);

export default router;
