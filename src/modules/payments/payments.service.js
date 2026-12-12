import crypto from "node:crypto";
import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import { notifyUser } from "../../services/notification.service.js";
import { withStockAlert } from "../../services/stockAlerts.service.js";

// Small helper to talk to Paystack
async function paystack(method, path, body) {
  if (!env.PAYSTACK_SECRET_KEY) throw new AppError("Payments are not configured", 500);

  const res = await fetch(`https://api.paystack.co${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.status) throw new AppError(json.message || "Payment provider error", 502);
  return json;
}

// Step 1: the customer wants to pay for an order
export async function initializePayment(userId, { orderId }) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId },
    include: { user: true },
  });
  if (!order) throw new AppError("Order not found", 404);
  if (order.status !== "PENDING") throw new AppError("This order is not waiting for payment", 409);

  const reference = `PAY-${order.orderNumber}-${crypto.randomBytes(3).toString("hex")}`;
  const amountInKobo = Math.round(Number(order.total) * 100); // Paystack uses kobo

  const result = await paystack("POST", "/transaction/initialize", {
    email: order.user.email,
    amount: amountInKobo,
    currency: "NGN",
    reference,
    callback_url: `${env.CLIENT_URL}/payment/callback`,
    metadata: { orderId: order.id, orderNumber: order.orderNumber },
  });

  await prisma.payment.create({
    data: { orderId: order.id, provider: "paystack", reference, amount: order.total },
  });

  return { authorizationUrl: result.data.authorization_url, reference };
}

// Marks a payment as paid. Safe to call many times (webhook AND verify both call it).
export async function confirmPayment(reference, paystackData) {
  const payment = await prisma.payment.findUnique({
    where: { reference },
    include: { order: { include: { user: true, items: true } } },
  });
  if (!payment || payment.status === "SUCCESS") return;

  // The amount Paystack says was paid must match what we asked for
  const expected = Math.round(Number(payment.amount) * 100);
  if (Number(paystackData.amount) !== expected || paystackData.currency !== "NGN") {
    console.error(`⚠️ Payment ${reference}: amount/currency mismatch. Not confirmed.`);
    return;
  }

  let confirmed = false;
  try {
    await prisma.$transaction(async (tx) => {
      // Only one caller can flip PENDING to SUCCESS
      const claimed = await tx.payment.updateMany({
        where: { id: payment.id, status: "PENDING" },
        data: { status: "SUCCESS", paidAt: new Date() },
      });
      if (claimed.count === 0) return;

      const order = await tx.order.findUnique({ where: { id: payment.orderId } });

      if (order.status === "PENDING") {
        await tx.order.update({ where: { id: order.id }, data: { status: "PAID" } });
      } else if (order.status === "CANCELLED") {
        // The order expired before the money arrived. Try to take the stock again.
        for (const item of payment.order.items) {
          if (!item.variantId) throw new Error("REVIVE_FAILED");
          const taken = await tx.productVariant.updateMany({
            where: { id: item.variantId, stock: { gte: item.quantity } },
            data: { stock: { decrement: item.quantity } },
          });
          if (taken.count === 0) throw new Error("REVIVE_FAILED");
        }
        await tx.order.update({ where: { id: order.id }, data: { status: "PAID" } });
      }
      confirmed = true;
    });
  } catch (err) {
    if (err.message !== "REVIVE_FAILED") throw err;

    // Money was received but the items are gone: record the payment and flag a refund
    await prisma.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: { status: "SUCCESS", paidAt: new Date() },
    });
    console.error(`🚨 REFUND NEEDED: ${reference} was paid for cancelled order ${payment.order.orderNumber} and stock is gone.`);
    return;
  }

  if (confirmed) {
    try {
      await notifyUser(payment.order.user, {
        type: "ORDER_UPDATE",
        title: "Payment received",
        message: `We received your payment for order ${payment.order.orderNumber}. We'll start preparing it soon.`,
      });
    } catch (err) {
      console.error("Payment notification failed:", err.message); // never undo a payment over a message
    }
  }
}

// Step 2 (backup): the customer's browser comes back and asks us to double-check with Paystack
export async function verifyPayment(userId, reference) {
  const payment = await prisma.payment.findFirst({ where: { reference, order: { userId } } });
  if (!payment) throw new AppError("Payment not found", 404);

  if (payment.status === "PENDING") {
    const { data } = await paystack("GET", `/transaction/verify/${encodeURIComponent(reference)}`);
    if (data.status === "success") {
      await confirmPayment(reference, data);
    } else if (data.status === "failed") {
      await prisma.payment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: { status: "FAILED" } });
    }
  }

  const fresh = await prisma.payment.findUnique({ where: { id: payment.id }, select: { status: true } });
  const order = await prisma.order.findUnique({
    where: { id: payment.orderId },
    select: { id: true, orderNumber: true, status: true },
  });
  return { paymentStatus: fresh.status, order };
}

// Step 2 (main): Paystack calls us directly when a payment succeeds
export async function handleWebhook(event) {
  if (event.event === "charge.success") {
    await confirmPayment(event.data.reference, event.data);
  }
}