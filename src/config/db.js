import mongoose from "mongoose";
import logger from "../utils/logger.js";

const buildConnectionOptions = () => {
  const options = {
    serverSelectionTimeoutMS: Number(process.env.MONGO_TIMEOUT_MS) || 8000,
  };

  if (process.env.MONGO_APP_NAME) {
    options.appName = process.env.MONGO_APP_NAME;
  }

  if (process.env.MONGO_TLS_ALLOW_INVALID === "true") {
    options.tlsAllowInvalidCertificates = true;
    options.tlsAllowInvalidHostnames = true;
  }

  return options;
};

const connectDB = async () => {
  const uri = process.env.MONGO_URI;

  if (!uri) {
    logger.error("MongoDB connection error: MONGO_URI is not defined");
    process.exit(1);
  }

  try {
    await mongoose.connect(uri, buildConnectionOptions());
    logger.info("Connected to MongoDB");
  } catch (err) {
    logger.error("MongoDB connection error", { err });
    process.exit(1);
  }
};

export default connectDB;
