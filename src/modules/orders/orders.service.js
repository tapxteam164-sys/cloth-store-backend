import crypto from "node:crypto";
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { notifyUser } from "../../services/notification.service.js";

const round2 = (n) => Math.round(n * 100) / 100;

function makeOrderNumber() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `ORD-${date}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

// ── CHECKOUT ──
export async function checkout(userId, { addressId }) {
  const address = await prisma.address.findFirst({ where: { id: addressId, userId } });
  if (!address) throw new AppError("Address not found", 404);

  // Everything inside this block succeeds together or fails together
  const order = await prisma.$transaction(
    async (tx) => {
      const cartItems = await tx.cartItem.findMany({
        where: { cart: { userId } },
        include: { variant: { include: { product: true } } },
      });
      if (cartItems.length === 0) throw new AppError("Your cart is empty", 400);

      let subtotal = 0;
      const orderItems = [];

      for (const item of cartItems) {
        const { variant } = item;
        const { product } = variant;

        if (!product.isActive) throw new AppError(`${product.name} is no longer available`, 409);

        // Take the stock ONLY IF enough is left. The check and the subtraction
        // happen in one database step, so two buyers can't take the last item.
        const taken = await tx.productVariant.updateMany({
          where: { id: variant.id, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        });
        if (taken.count === 0) {
          throw new AppError(
            `Not enough stock for ${product.name} (${variant.size}, ${variant.color})`,
            409
          );
        }

        const unitPrice = Number(product.price); // price always comes from the database
        subtotal += unitPrice * item.quantity;
        orderItems.push({
          variantId: variant.id,
          productName: product.name,
          size: variant.size,
          color: variant.color,
          unitPrice,
          quantity: item.quantity,
        });
      }

      subtotal = round2(subtotal);

      const created = await tx.order.create({
        data: {
          orderNumber: makeOrderNumber(),
          userId,
          subtotal,
          total: subtotal,
          shippingAddress: {
            fullName: address.fullName,
            phone: address.phone,
            street: address.street,
            city: address.city,
            state: address.state,
            country: address.country,
          },
          items: { create: orderItems },
        },
        include: { items: true },
      });

      await tx.cartItem.deleteMany({ where: { cart: { userId } } });
      return created;
    },
    { timeout: 15000 }
  );

  return { order };
}

// ── CUSTOMER ──
export async function listMyOrders(userId, q) {
  const where = { userId, ...(q.status && { status: q.status }) };
  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      include: { items: true },
    }),
  ]);
  return {
    orders,
    pagination: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  };
}

export async function getMyOrder(userId, id) {
  // Look up by BOTH id and userId, so users can't read each other's orders
  const order = await prisma.order.findFirst({
    where: { id, userId },
    include: { items: true, payments: { select: { status: true, paidAt: true, amount: true } } },
  });
  if (!order) throw new AppError("Order not found", 404);
  return { order };
}

// Cancels an UNPAID order and puts the stock back. userId = null means "admin".
export async function cancelOrder(orderId, userId = null) {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, ...(userId && { userId }) },
      include: { items: true },
    });
    if (!order) throw new AppError("Order not found", 404);

    // Only flips PENDING to CANCELLED once, so stock can never be restored twice
    const changed = await tx.order.updateMany({
      where: { id: order.id, status: "PENDING" },
      data: { status: "CANCELLED" },
    });
    if (changed.count === 0) throw new AppError("Only unpaid orders can be cancelled", 409);

    for (const item of order.items) {
      if (item.variantId) {
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stock: { increment: item.quantity } },
        });
      }
    }
  });
  return { message: "Order cancelled" };
}

// ── ADMIN ──
export async function adminListOrders(q) {
  const where = q.status ? { status: q.status } : {};
  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      include: {
        items: true,
        user: { select: { id: true, name: true, email: true, phone: true } },
      },
    }),
  ]);
  return {
    orders,
    pagination: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  };
}

export async function adminGetOrder(id) {
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: true,
      payments: true,
      user: { select: { id: true, name: true, email: true, phone: true } },
    },
  });
  if (!order) throw new AppError("Order not found", 404);
  return { order };
}

// An order can only move forward, one step at a time
const NEXT_STATUS = {
  PAID: ["PROCESSING"],
  PROCESSING: ["READY"],
  READY: ["COMPLETED"],
};

const STATUS_MESSAGES = {
  PROCESSING: { type: "ORDER_UPDATE", title: "We're preparing your order", text: (n) => `Order ${n} is now being prepared.` },
  READY: { type: "ORDER_READY", title: "Your order is ready!", text: (n) => `Good news! Order ${n} is ready.` },
  COMPLETED: { type: "ORDER_UPDATE", title: "Order completed", text: (n) => `Order ${n} is complete. Thank you for shopping with us!` },
};

export async function updateStatus(id, status) {
  const order = await prisma.order.findUnique({ where: { id }, include: { user: true } });
  if (!order) throw new AppError("Order not found", 404);

  if (!NEXT_STATUS[order.status]?.includes(status)) {
    throw new AppError(`Cannot move an order from ${order.status} to ${status}`, 409);
  }

  const updated = await prisma.order.update({ where: { id }, data: { status } });

  const msg = STATUS_MESSAGES[status];
  
    await notifyUser(order.user, {
    type: msg.type,
    title: msg.title,
    message: msg.text(order.orderNumber),
    whatsapp: status === "READY",
  });

  return { order: updated };
}