import jwt from "jsonwebtoken";
import logger from "../utils/logger.js";

const authMiddleware = (req, res, next) => {
  const token = req.cookies?.Wangchen_token;

  if (!token) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    logger.warn("Auth token verification failed", { err });
    res.status(401).json({ message: "Session expired, please login again" });
  }
};

export default authMiddleware;
