import crypto from "node:crypto";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { env } from "../../config/env.js";
import * as s from "./payments.service.js";

export const initialize = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, ...(await s.initializePayment(req.user.id, req.body)) });
});

export const verify = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.verifyPayment(req.user.id, req.params.reference)) });
});

export const webhook = asyncHandler(async (req, res) => {
  const signature = req.headers["x-paystack-signature"];
  if (!env.PAYSTACK_SECRET_KEY || !signature || !req.rawBody) return res.sendStatus(401);

  const expected = crypto.createHmac("sha512", env.PAYSTACK_SECRET_KEY).update(req.rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.sendStatus(401);

  await s.handleWebhook(req.body); // if this throws, Paystack gets a 500 and retries later
  res.sendStatus(200);
});