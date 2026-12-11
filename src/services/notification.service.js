import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/AppError.js";

const transporter =
  env.SMTP_USER && env.SMTP_PASS
    ? nodemailer.createTransport({
        service: "gmail",
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
      })
    : null;

export async function sendEmail({ to, subject, text }) {
  if (!transporter) {
    // No email configured: print it so you can test during development
    console.log("\n📧 [DEV EMAIL - not actually sent]");
    console.log(`To: ${to}\nSubject: ${subject}\n${text}\n`);
    return;
  }
  await transporter.sendMail({
    from: env.EMAIL_FROM || `"Cloth Store" <${env.SMTP_USER}>`,
    to,
    subject,
    text,
  });
}

export async function sendOtpEmail(user, code, purpose) {
  const title = purpose === "VERIFY_ACCOUNT" ? "Verify your account" : "Reset your password";
  const text = `Hello ${user.name},\n\nYour code is: ${code}\n\nIt expires in 10 minutes. If you didn't request this, ignore this email.`;

  let status = "SENT";
  try {
    await sendEmail({ to: user.email, subject: title, text });
  } catch (err) {
    console.error("Email failed:", err.message);
    status = "FAILED";
  }

  await prisma.notification.create({
    data: {
      userId: user.id,
      type: "OTP",
      channel: "EMAIL",
      title,
      message: "A verification code was sent to your email",
      status,
      sentAt: status === "SENT" ? new Date() : null,
    },
  });

  if (status === "FAILED") {
    throw new AppError("Could not send the email. Please try again.", 502);
  }
}

export async function notifyUser(user, { type, title, message }) {
  let status = "SENT";
  try {
    await sendEmail({ to: user.email, subject: title, text: `Hello ${user.name},\n\n${message}` });
  } catch (err) {
    console.error("Email failed:", err.message);
    status = "FAILED";
  }

  await prisma.notification.createMany({
    data: [
      {
        userId: user.id, type, channel: "EMAIL", title, message, status,
        sentAt: status === "SENT" ? new Date() : null,
      },
      { userId: user.id, type, channel: "IN_APP", title, message, status: "SENT", sentAt: new Date() },
    ],
  });
}