import crypto from "node:crypto";
import { prisma } from "../../config/prisma.js";
import { supabase } from "../../config/supabase.js";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import { notifyUser } from "../../services/notification.service.js";

const MAX_OPEN_REQUESTS = 10; // stops one user from flooding you
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

async function uploadReferenceImage(file) {
  if (!supabase) throw new AppError("Image storage is not configured", 500);

  const path = `requests/${crypto.randomUUID()}.${EXT[file.mimetype]}`;
  const bucket = supabase.storage.from(env.SUPABASE_BUCKET);
  const { error } = await bucket.upload(path, file.buffer, { contentType: file.mimetype });
  if (error) throw new AppError("Image upload failed. Please try again.", 502);

  return bucket.getPublicUrl(path).data.publicUrl;
}

// ── CUSTOMER ──
export async function createRequest(userId, data, file) {
  const open = await prisma.productRequest.count({ where: { userId, status: "PENDING" } });
  if (open >= MAX_OPEN_REQUESTS) {
    throw new AppError("You have too many open requests. Close some or wait for replies.", 429);
  }

  const imageUrl = file ? await uploadReferenceImage(file) : undefined;
  const request = await prisma.productRequest.create({ data: { ...data, userId, imageUrl } });
  return { request };
}

export async function listMyRequests(userId) {
  const requests = await prisma.productRequest.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: { matchedProduct: { select: { id: true, name: true, slug: true } } },
  });
  return { requests };
}

// userId = null means "admin"
export async function closeRequest(id, userId = null) {
  const result = await prisma.productRequest.updateMany({
    where: { id, status: "PENDING", ...(userId && { userId }) },
    data: { status: "CLOSED" },
  });
  if (result.count === 0) throw new AppError("Request not found or already handled", 404);
  return { message: "Request closed" };
}

// ── ADMIN ──
export async function adminListRequests(q) {
  const where = {
    ...(q.status && { status: q.status }),
    ...(q.search && {
      OR: [
        { title: { contains: q.search, mode: "insensitive" } },
        { description: { contains: q.search, mode: "insensitive" } },
      ],
    }),
  };

  const [total, requests] = await Promise.all([
    prisma.productRequest.count({ where }),
    prisma.productRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        matchedProduct: { select: { id: true, name: true, slug: true } },
      },
    }),
  ]);

  return {
    requests,
    pagination: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  };
}

// Products whose name shares a word with the request title
export async function suggestProducts(id) {
  const request = await prisma.productRequest.findUnique({ where: { id } });
  if (!request) throw new AppError("Request not found", 404);

  const words = request.title
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length >= 3);
  if (words.length === 0) return { suggestions: [] };

  const suggestions = await prisma.product.findMany({
    where: {
      isActive: true,
      OR: words.map((w) => ({ name: { contains: w, mode: "insensitive" } })),
    },
    take: 10,
    select: { id: true, name: true, slug: true, price: true },
  });
  return { suggestions };
}

export async function fulfillRequest(id, productId) {
  const request = await prisma.productRequest.findUnique({ where: { id }, include: { user: true } });
  if (!request) throw new AppError("Request not found", 404);
  if (request.status !== "PENDING") throw new AppError("This request was already handled", 409);

  const product = await prisma.product.findFirst({ where: { id: productId, isActive: true } });
  if (!product) throw new AppError("Product not found or hidden", 404);

  // Only one admin click can win, so the customer is never notified twice
  const claimed = await prisma.productRequest.updateMany({
    where: { id, status: "PENDING" },
    data: { status: "AVAILABLE", matchedProductId: product.id },
  });
  if (claimed.count === 0) throw new AppError("This request was already handled", 409);

  await notifyUser(request.user, {
    type: "PRODUCT_AVAILABLE",
    title: "The item you wanted is available!",
    message: `You asked for "${request.title}". We now have ${product.name}: ${env.CLIENT_URL}/products/${product.slug}`,
    whatsapp: true,
  });

  return { message: "Request fulfilled and customer notified" };
}