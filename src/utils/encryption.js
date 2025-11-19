import crypto from "crypto";
import logger from "./logger.js";

const keyMaterial = process.env.DATA_ENCRYPTION_KEY || "";

const deriveKey = (raw) => {
  if (!raw) {
    throw new Error("DATA_ENCRYPTION_KEY is required but not provided");
  }

  const base64Key = Buffer.from(raw, "base64");
  if (base64Key.length === 32) {
    return base64Key;
  }

  const hexKey = Buffer.from(raw, "hex");
  if (hexKey.length === 32) {
    return hexKey;
  }

  throw new Error(
    "DATA_ENCRYPTION_KEY must be a 32-byte value encoded as base64 or hex"
  );
};

let encryptionKey;

try {
  encryptionKey = deriveKey(keyMaterial);
} catch (err) {
  logger.error("Failed to initialize encryption module", { err });
  throw err;
}

const IV_LENGTH = 12; // AES-GCM recommended IV size
const AUTH_TAG_LENGTH = 16;

export const encryptText = (plainText) => {
  if (!plainText) {
    return "";
  }

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([iv, authTag, encrypted]).toString("base64");
};

export const decryptText = (cipherText) => {
  if (!cipherText) {
    return "";
  }

  const payload = Buffer.from(cipherText, "base64");
  if (payload.length < IV_LENGTH + AUTH_TAG_LENGTH) {
    throw new Error("Encrypted payload is too short");
  }

  const iv = payload.subarray(0, IV_LENGTH);
  const authTag = payload.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const data = payload.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

  const decipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);

  return decrypted.toString("utf8");
};
