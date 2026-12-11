import { prisma } from "../config/prisma.js";
import { cancelOrder } from "../modules/orders/orders.service.js";

const EXPIRY_MINUTES = 30;
const CHECK_EVERY_MS = 5 * 60 * 1000;

async function expireUnpaidOrders() {
  const cutoff = new Date(Date.now() - EXPIRY_MINUTES * 60 * 1000);
  const stale = await prisma.order.findMany({
    where: { status: "PENDING", createdAt: { lt: cutoff } },
    select: { id: true, orderNumber: true },
  });

  for (const order of stale) {
    try {
      await cancelOrder(order.id); // restores the stock too
      console.log(`⏰ Expired unpaid order ${order.orderNumber}`);
    } catch (err) {
      console.error(`Could not expire ${order.orderNumber}:`, err.message);
    }
  }
}

export function startOrderExpiryJob() {
  const run = () => expireUnpaidOrders().catch((err) => console.error("Expiry job failed:", err.message));
  run();
  setInterval(run, CHECK_EVERY_MS);
}