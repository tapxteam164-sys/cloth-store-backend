import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";

// Public lists show "Sade", not "Sade Johnson", to protect customers' privacy
const firstName = (name) => name.trim().split(" ")[0];

export async function listReviews(slug, q) {
  const product = await prisma.product.findFirst({ where: { slug, isActive: true }, select: { id: true } });
  if (!product) throw new AppError("Product not found", 404);

  const where = { productId: product.id };
  const [summary, reviews] = await Promise.all([
    prisma.review.aggregate({ where, _avg: { rating: true }, _count: { rating: true } }),
    prisma.review.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      include: { user: { select: { name: true } } },
    }),
  ]);

  const total = summary._count.rating;
  return {
    summary: {
      average: summary._avg.rating === null ? null : Math.round(summary._avg.rating * 10) / 10,
      count: total,
    },
    reviews: reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
      author: firstName(r.user.name),
    })),
    pagination: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  };
}

export async function createReview(userId, slug, data) {
  const product = await prisma.product.findUnique({ where: { slug }, select: { id: true } });
  if (!product) throw new AppError("Product not found", 404);

  // Did this user receive an order containing this product?
  const purchased = await prisma.orderItem.findFirst({
    where: { order: { userId, status: "COMPLETED" }, variant: { productId: product.id } },
    select: { id: true },
  });
  if (!purchased) throw new AppError("You can only review products you have bought and received", 403);

  const already = await prisma.review.findUnique({
    where: { userId_productId: { userId, productId: product.id } },
  });
  if (already) throw new AppError("You already reviewed this product. Edit your review instead.", 409);

  const review = await prisma.review.create({ data: { userId, productId: product.id, ...data } });
  return { review };
}

export async function updateReview(userId, id, data) {
  // Look up by BOTH id and userId, so users can only edit their own reviews
  const review = await prisma.review.findFirst({ where: { id, userId } });
  if (!review) throw new AppError("Review not found", 404);

  const updated = await prisma.review.update({ where: { id }, data });
  return { review: updated };
}

export async function deleteReview(userId, id) {
  const result = await prisma.review.deleteMany({ where: { id, userId } });
  if (result.count === 0) throw new AppError("Review not found", 404);
  return { message: "Review deleted" };
}

export async function adminDeleteReview(id) {
  await prisma.review.delete({ where: { id } }); // a missing id becomes a 404 via errorHandler
  return { message: "Review deleted" };
}