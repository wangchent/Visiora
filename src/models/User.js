import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, default: "user" },
    avatarUrl: {
      type: String,
      default:
        "https://res.cloudinary.com/demo/image/upload/v1699999999/default-avatar.png",
    },
    resetOtp: { type: String },
    resetOtpExpires: { type: Date },
    isEmailVerified: { type: Boolean, default: true },
    savedPhotos: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Photo" }],
      default: [],
    },
    twoFactorEnabled: { type: Boolean, default: false },
    twoFactorSecret: { type: String },
    twoFactorTempSecret: { type: String },
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
