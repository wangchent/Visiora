import nodemailer from "nodemailer";
import logger from "../utils/logger.js";

const {
  SMTP_HOST,
  SMTP_PORT,
  SMTP_USER,
  SMTP_PASS,
  SMTP_SECURE,
  MAIL_FROM,
} = process.env;

let transporter = null;
let transportReady = false;

if (SMTP_HOST && SMTP_PORT && SMTP_USER && SMTP_PASS) {
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: SMTP_SECURE === "true",
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });

  transporter
    .verify()
    .then(() => {
      transportReady = true;
      logger.info("SMTP transporter ready");
    })
    .catch((err) => {
      logger.error("SMTP configuration failed", { err });
    });
} else {
  logger.warn("SMTP environment variables missing. Emails will be logged instead.");
}

const fallbackSend = async ({ to, subject, text }) => {
  logger.info("Email preview (SMTP disabled)", { to, subject, text });
};

const sendEmail = async ({ to, subject, text, html }) => {
  if (!transporter || !transportReady) {
    await fallbackSend({ to, subject, text });
    return;
  }

  try {
    await transporter.sendMail({
      from: MAIL_FROM || SMTP_USER,
      to,
      subject,
      text,
      html,
    });
    logger.debug("Email dispatched", { to, subject });
  } catch (err) {
    logger.error("Email dispatch failed", { err, to, subject });
    await fallbackSend({ to, subject, text: text || html || "" });
  }
};

export default sendEmail;
