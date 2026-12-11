import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";

export async function listWishlist(userId) {
  const rows = await prisma.wishlistItem.findMany({
    where: { userId, product: { isActive: true } },
    orderBy: { createdAt: "desc" },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          price: true,
          images: { orderBy: { position: "asc" }, take: 1 },
          variants: { select: { stock: true } },
        },
      },
    },
  });

  const items = rows.map((r) => ({
    id: r.id,
    addedAt: r.createdAt,
    product: {
      id: r.product.id,
      name: r.product.name,
      slug: r.product.slug,
      price: Number(r.product.price),
      image: r.product.images[0]?.url ?? null,
      inStock: r.product.variants.some((v) => v.stock > 0),
    },
  }));
  return { items };
}

export async function addToWishlist(userId, productId) {
  const product = await prisma.product.findFirst({ where: { id: productId, isActive: true } });
  if (!product) throw new AppError("Product not found", 404);

  // upsert = adding the same product twice does nothing, no error
  await prisma.wishlistItem.upsert({
    where: { userId_productId: { userId, productId } },
    update: {},
    create: { userId, productId },
  });
  return { message: "Added to wishlist" };
}

export async function removeFromWishlist(userId, productId) {
  await prisma.wishlistItem.deleteMany({ where: { userId, productId } });
  return { message: "Removed from wishlist" };
}