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

// Turns 08012345678 or 2348012345678 into +2348012345678
function normalizePhone(phone) {
  const p = phone.replace(/[\s()-]/g, "");
  if (p.startsWith("+")) return p;
  if (p.startsWith("0")) return `+234${p.slice(1)}`;
  if (p.startsWith("234")) return `+${p}`;
  return `+${p}`;
}

export async function sendWhatsApp({ to, text }) {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_WHATSAPP_FROM: from } = env;

  if (!sid || !token || !from) {
    console.log("\n💬 [DEV WHATSAPP - not actually sent]");
    console.log(`To: ${normalizePhone(to)}\n${text}\n`);
    return;
  }

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: { Authorization: "Basic " + Buffer.from(`${sid}:${token}`).toString("base64") },
    body: new URLSearchParams({ From: from, To: `whatsapp:${normalizePhone(to)}`, Body: text }),
  });
  if (!res.ok) throw new Error(`WhatsApp failed (${res.status}): ${await res.text()}`);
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

export async function notifyUser(user, { type, title, message, whatsapp = false }) {
  const text = `Hello ${user.name},\n\n${message}`;
  const rows = [];

  // Email
  let emailStatus = "SENT";
  try {
    await sendEmail({ to: user.email, subject: title, text });
  } catch (err) {
    console.error("Email failed:", err.message);
    emailStatus = "FAILED";
  }
  rows.push({
    userId: user.id, type, channel: "EMAIL", title, message, status: emailStatus,
    sentAt: emailStatus === "SENT" ? new Date() : null,
  });

  // WhatsApp (only when asked for, and only if the user has a phone number)
  if (whatsapp && user.phone) {
    let waStatus = "SENT";
    try {
      await sendWhatsApp({ to: user.phone, text: `${title}\n\n${text}` });
    } catch (err) {
      console.error(err.message);
      waStatus = "FAILED";
    }
    rows.push({
      userId: user.id, type, channel: "WHATSAPP", title, message, status: waStatus,
      sentAt: waStatus === "SENT" ? new Date() : null,
    });
  }

  // In-app notification bar
  rows.push({ userId: user.id, type, channel: "IN_APP", title, message, status: "SENT", sentAt: new Date() });

  await prisma.notification.createMany({ data: rows });
}