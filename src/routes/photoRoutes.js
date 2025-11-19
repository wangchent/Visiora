import express from "express";
import multer from "multer";
import {
  createPhoto,
  getAllPhotos,
  getMyPhotos,
  deletePhoto,
  getSavedPhotos,
  savePhoto,
  unsavePhoto,
} from "../controllers/photoController.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 9 * 1024 * 1024 }, // 9 MB
});

router.get("/", getAllPhotos);
router.get("/me", authMiddleware, getMyPhotos);
router.get("/saved", authMiddleware, getSavedPhotos);
router.post("/", authMiddleware, upload.single("image"), createPhoto);
router.delete("/:id", authMiddleware, deletePhoto);
router.post("/:id/save", authMiddleware, savePhoto);
router.delete("/:id/save", authMiddleware, unsavePhoto);

export default router;
