import mongoose from "mongoose";

const photoSchema = new mongoose.Schema(
  {
    imageUrl: { type: String, required: true },
    publicId: { type: String, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    caption: { type: String, trim: true },
  },
  { timestamps: true }
);

export default mongoose.model("Photo", photoSchema);
