import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";

// Every user has one cart; create it the first time it's needed
const getOrCreateCart = (userId) =>
  prisma.cart.upsert({ where: { userId }, update: {}, create: { userId } });

export async function getCart(userId) {
  const cart = await getOrCreateCart(userId);

  const rows = await prisma.cartItem.findMany({
    where: { cartId: cart.id },
    include: {
      variant: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              price: true,
              isActive: true,
              images: { orderBy: { position: "asc" }, take: 1 },
            },
          },
        },
      },
    },
  });

  const items = rows.map((row) => {
    const { variant } = row;
    const unitPrice = Number(variant.product.price);
    return {
      id: row.id,
      quantity: row.quantity,
      variantId: variant.id,
      size: variant.size,
      color: variant.color,
      stock: variant.stock,
      product: {
        id: variant.product.id,
        name: variant.product.name,
        slug: variant.product.slug,
        image: variant.product.images[0]?.url ?? null,
      },
      unitPrice,
      lineTotal: unitPrice * row.quantity,
      // false if the product was hidden or stock dropped below the quantity
      available: variant.product.isActive && variant.stock >= row.quantity,
    };
  });

  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  return { cart: { items, itemCount: items.length, subtotal } };
}

export async function addItem(userId, { variantId, quantity }) {
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    include: { product: { select: { isActive: true } } },
  });
  if (!variant || !variant.product.isActive) throw new AppError("This item is not available", 404);

  const cart = await getOrCreateCart(userId);
  const existing = await prisma.cartItem.findUnique({
    where: { cartId_variantId: { cartId: cart.id, variantId } },
  });

  const newQuantity = (existing?.quantity ?? 0) + quantity;
  if (newQuantity > variant.stock) {
    throw new AppError(`Only ${variant.stock} left in stock for this size and color`, 409);
  }

  await prisma.cartItem.upsert({
    where: { cartId_variantId: { cartId: cart.id, variantId } },
    update: { quantity: newQuantity },
    create: { cartId: cart.id, variantId, quantity },
  });
  return getCart(userId);
}

// Look up by BOTH item id and owner, so users can only change their own cart
async function getOwnedItem(userId, itemId) {
  const item = await prisma.cartItem.findFirst({
    where: { id: itemId, cart: { userId } },
    include: { variant: true },
  });
  if (!item) throw new AppError("Cart item not found", 404);
  return item;
}

export async function updateItem(userId, itemId, { quantity }) {
  const item = await getOwnedItem(userId, itemId);
  if (quantity > item.variant.stock) {
    throw new AppError(`Only ${item.variant.stock} left in stock`, 409);
  }
  await prisma.cartItem.update({ where: { id: item.id }, data: { quantity } });
  return getCart(userId);
}

export async function removeItem(userId, itemId) {
  const item = await getOwnedItem(userId, itemId);
  await prisma.cartItem.delete({ where: { id: item.id } });
  return getCart(userId);
}

export async function clearCart(userId) {
  await prisma.cartItem.deleteMany({ where: { cart: { userId } } });
  return getCart(userId);
}