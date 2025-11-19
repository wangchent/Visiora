import Photo from "../models/Photo.js";
import User from "../models/User.js";
import cloudinary from "../config/cloudinary.js";
import {
  sanitizeOptionalString,
  sanitizeObjectId,
} from "../utils/sanitizer.js";
import logger from "../utils/logger.js";
import { encryptText, decryptText } from "../utils/encryption.js";

const getUserId = (req) => req.user?.id || req.user?._id;

const uploadToCloudinary = async (file) => {
  const base64 = file.buffer.toString("base64");
  const dataURI = `data:${file.mimetype};base64,${base64}`;

  return cloudinary.uploader.upload(dataURI, {
    folder: "visiora",
    resource_type: "image",
  });
};

const decryptCaptionValue = (value) => {
  if (!value) {
    return "";
  }
  try {
    return decryptText(value);
  } catch (err) {
    logger.debug("Failed to decrypt photo caption", { err });
    return value;
  }
};

const formatPhotoResponse = (photo) => {
  if (!photo) {
    return photo;
  }
  const plain =
    typeof photo.toObject === "function" ? photo.toObject() : { ...photo };
  plain.caption = decryptCaptionValue(plain.caption);
  if (plain.user && typeof plain.user.toObject === "function") {
    plain.user = plain.user.toObject();
  }
  return plain;
};

const formatPhotoCollection = (photos = []) =>
  photos.map((photo) => formatPhotoResponse(photo));

export const createPhoto = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Please attach an image" });
    }

    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const uploadResult = await uploadToCloudinary(req.file);

    const caption = sanitizeOptionalString(req.body.caption, {
      maxLength: 200,
    });
    const encryptedCaption = caption ? encryptText(caption) : "";

    const photo = await Photo.create({
      imageUrl: uploadResult.secure_url,
      publicId: uploadResult.public_id,
      user: userId,
      caption: encryptedCaption,
    });

    const populated = await photo.populate("user", "name avatarUrl");

    res.status(201).json(formatPhotoResponse(populated));
  } catch (err) {
    logger.error("Photo Upload Error", { err });
    res.status(500).json({ message: "Unable to upload image right now" });
  }
};

export const getAllPhotos = async (_req, res) => {
  try {
    const photos = await Photo.find()
      .sort({ createdAt: -1 })
      .limit(60)
      .populate("user", "name avatarUrl")
      .lean();

    res.json(formatPhotoCollection(photos));
  } catch (err) {
    logger.error("Fetch Photos Error", { err });
    res.status(500).json({ message: "Unable to load images" });
  }
};

export const getMyPhotos = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const photos = await Photo.find({ user: userId })
      .sort({ createdAt: -1 })
      .populate("user", "name avatarUrl")
      .lean();

    res.json(formatPhotoCollection(photos));
  } catch (err) {
    logger.error("Fetch My Photos Error", { err });
    res.status(500).json({ message: "Unable to load your images" });
  }
};

export const deletePhoto = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Authentication required" });
    }
    const isAdmin = req.user?.role === "admin";

    const photoId = sanitizeObjectId(req.params.id);
    if (!photoId) {
      return res.status(400).json({ message: "Photo ID is required" });
    }

    const photo = await Photo.findById(photoId);

    if (!photo) {
      return res.status(404).json({ message: "Photo not found" });
    }

    if (!isAdmin && photo.user.toString() !== userId.toString()) {
      return res.status(403).json({ message: "You cannot delete this photo" });
    }

    if (photo.publicId) {
      try {
        await cloudinary.uploader.destroy(photo.publicId);
      } catch (cloudErr) {
        logger.warn("Cloudinary cleanup failed", { err: cloudErr });
      }
    }

    await photo.deleteOne();
    await User.updateMany(
      { savedPhotos: photo._id },
      { $pull: { savedPhotos: photo._id } }
    );

    res.json({
      message: isAdmin ? "Photo removed by admin" : "Photo deleted",
    });
  } catch (err) {
    logger.error("Delete Photo Error", { err });
    res.status(500).json({ message: "Unable to delete photo" });
  }
};

export const getSavedPhotos = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const user = await User.findById(userId)
      .select("savedPhotos")
      .populate({
        path: "savedPhotos",
        populate: { path: "user", select: "name avatarUrl" },
      })
      .lean();

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const photos = (user.savedPhotos || [])
      .filter((photo) => !!photo)
      .map((photo) => formatPhotoResponse(photo));

    res.json(photos);
  } catch (err) {
    logger.error("Fetch Saved Photos Error", { err });
    res.status(500).json({ message: "Unable to load saved photos" });
  }
};

export const savePhoto = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const photoId = sanitizeObjectId(req.params.id);
    if (!photoId) {
      return res.status(400).json({ message: "Photo ID is required" });
    }

    const photo = await Photo.findById(photoId).populate(
      "user",
      "name avatarUrl"
    );
    if (!photo) {
      return res.status(404).json({ message: "Photo not found" });
    }

    const user = await User.findById(userId).select("savedPhotos");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const savedList = Array.isArray(user.savedPhotos) ? user.savedPhotos : [];
    const alreadySaved = savedList.some(
      (savedId) => savedId.toString() === photoId
    );

    if (!alreadySaved) {
      user.savedPhotos = [photo._id, ...savedList];
      await user.save();
    }

    const formattedPhoto = formatPhotoResponse(photo);

    res.json({
      message: alreadySaved ? "Photo already saved" : "Photo saved",
      photo: formattedPhoto,
    });
  } catch (err) {
    logger.error("Save Photo Error", { err });
    res.status(500).json({ message: "Unable to save photo right now" });
  }
};

export const unsavePhoto = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const photoId = sanitizeObjectId(req.params.id);
    if (!photoId) {
      return res.status(400).json({ message: "Photo ID is required" });
    }

    await User.findByIdAndUpdate(userId, {
      $pull: { savedPhotos: photoId },
    });

    res.json({ message: "Photo removed from saved" });
  } catch (err) {
    logger.error("Unsave Photo Error", { err });
    res.status(500).json({ message: "Unable to remove saved photo" });
  }
};
