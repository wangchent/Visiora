const STRIP_TAGS_REGEX = /<[^>]*>/g;
const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]+/g;

const normalizeInput = (value) => {
  if (value === undefined || value === null) {
    return "";
  }
  return String(value);
};

export const sanitizeString = (value, options = {}) => {
  const { maxLength = 200, allowEmpty = false } = options;
  let sanitized = normalizeInput(value);

  sanitized = sanitized.replace(STRIP_TAGS_REGEX, "");
  sanitized = sanitized.replace(CONTROL_CHARS_REGEX, "");
  sanitized = sanitized.replace(/\s+/g, " ").trim();

  if (!allowEmpty && !sanitized) {
    return "";
  }

  if (sanitized.length > maxLength) {
    sanitized = sanitized.slice(0, maxLength);
  }

  return sanitized;
};

export const sanitizeOptionalString = (value, options = {}) => {
  if (value === undefined || value === null || value === "") {
    return "";
  }
  return sanitizeString(value, { ...options, allowEmpty: true });
};

export const sanitizeEmail = (value) => {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().toLowerCase();
};

export const sanitizePassword = (value) => {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim();
};

export const sanitizeToken = (value, { maxLength = 6, allowAlphas = false } = {}) => {
  if (typeof value !== "string") {
    return "";
  }
  const pattern = allowAlphas ? /[^0-9a-z]/gi : /[^0-9]/g;
  const cleaned = value.replace(pattern, "");
  return cleaned.slice(0, maxLength);
};

export const sanitizeObjectId = (value) => {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim();
};
