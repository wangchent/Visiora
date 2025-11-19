import dns from "dns/promises";
import logger from "./logger.js";

const EMAIL_REGEX =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

const COMMON_DOMAIN_CORRECTIONS = {
  "gamil.com": "gmail.com",
  "gmail.con": "gmail.com",
  "gnail.com": "gmail.com",
  "gmial.com": "gmail.com",
  "hotmial.com": "hotmail.com",
  "hotmil.com": "hotmail.com",
  "outlok.com": "outlook.com",
  "yaho.com": "yahoo.com",
  "yahho.com": "yahoo.com",
};

const DISPOSABLE_DOMAINS = new Set([
  "10minutemail.com",
  "dispostable.com",
  "guerrillamail.com",
  "maildrop.cc",
  "mailinator.com",
  "tempmail.com",
  "throwawaymail.com",
]);

const hasValidMxRecords = async (domain) => {
  try {
    const records = await dns.resolveMx(domain);
    return Array.isArray(records) && records.length > 0;
  } catch (error) {
    if (["ENODATA", "ENOTFOUND", "ETIMEOUT", "EREFUSED"].includes(error?.code)) {
      return false;
    }
    logger.error("MX lookup error", { err: error, domain });
    return false;
  }
};

export const validateEmailAddress = async (email) => {
  const normalized = email?.trim().toLowerCase();

  if (!normalized || !EMAIL_REGEX.test(normalized)) {
    return { valid: false, reason: "format" };
  }

  const [, domain] = normalized.split("@");

  if (COMMON_DOMAIN_CORRECTIONS[domain]) {
    const suggested = normalized.replace(
      domain,
      COMMON_DOMAIN_CORRECTIONS[domain]
    );
    return { valid: false, reason: "typo", suggestion: suggested };
  }

  if (DISPOSABLE_DOMAINS.has(domain)) {
    return { valid: false, reason: "disposable" };
  }

  const hasMx = await hasValidMxRecords(domain);

  if (!hasMx) {
    return { valid: false, reason: "mx" };
  }

  return { valid: true };
};
