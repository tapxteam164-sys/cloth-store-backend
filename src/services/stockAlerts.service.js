import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { notifyUser } from "./notification.service.js";

async function productInStock(productId) {
  const total = await prisma.productVariant.aggregate({
    where: { productId },
    _sum: { stock: true },
  });
  return (total._sum.stock ?? 0) > 0;
}

async function notifyBackInStock(productId) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { name: true, slug: true, isActive: true },
  });
  if (!product || !product.isActive) return;

  const wishers = await prisma.wishlistItem.findMany({
    where: { productId },
    include: { user: true },
  });

  for (const w of wishers) {
    await notifyUser(w.user, {
      type: "BACK_IN_STOCK",
      title: "Back in stock!",
      message: `${product.name} is available again: ${env.CLIENT_URL}/products/${product.slug}`,
    });
  }
}

// Runs a stock change, then sends alerts only if the product just came back in stock
export async function withStockAlert(productId, action) {
  const before = await productInStock(productId);
  const result = await action();

  if (!before && (await productInStock(productId))) {
    // Runs in the background so the admin doesn't wait for every email
    notifyBackInStock(productId).catch((err) => console.error("Back-in-stock alert failed:", err.message));
  }
  return result;
}