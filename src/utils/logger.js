import { createLogger, format, transports } from "winston";

const { combine, timestamp, printf, colorize, errors, splat } = format;

const logLevel =
  process.env.LOG_LEVEL || (process.env.NODE_ENV === "production" ? "info" : "debug");

const logFormatter = printf(({ level, message, timestamp, stack, ...meta }) => {
  const base = stack || message;
  const metaPayload = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : "";
  return `${timestamp} [${level}] ${base}${metaPayload}`;
});

const logger = createLogger({
  level: logLevel,
  format: combine(timestamp(), errors({ stack: true }), splat(), logFormatter),
  transports: [
    new transports.Console({
      format: combine(
        colorize(),
        timestamp({ format: "YYYY-MM-DD HH:mm:ss.SSS" }),
        errors({ stack: true }),
        splat(),
        logFormatter
      ),
    }),
  ],
});

logger.stream = {
  write: (message) => logger.info(message.trim()),
};

export default logger;
