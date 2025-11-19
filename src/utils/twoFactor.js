import speakeasy from "speakeasy";

const APP_NAME = "Visiora";

export const generateTwoFactorSecret = (email) =>
  speakeasy.generateSecret({
    name: `${APP_NAME} (${email})`,
    length: 32,
  });

export const verifyTwoFactorToken = (secret, token) => {
  const sanitizedToken = token
    ? token
        .toString()
        .replace(/\s+/g, "")
        .trim()
    : "";

  if (!secret || !sanitizedToken) {
    return false;
  }

  return speakeasy.totp.verify({
    secret,
    encoding: "base32",
    token: sanitizedToken,
    window: 1,
  });
};
