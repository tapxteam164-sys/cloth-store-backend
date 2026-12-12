import crypto from "node:crypto";
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { slugify } from "../../utils/slugify.js";
import { withStockAlert } from "../../services/stockAlerts.service.js";

// ── helpers ──
async function uniqueSlug(name) {
  const base = slugify(name) || "product";
  let slug = base;
  while (await prisma.product.findUnique({ where: { slug } })) {
    slug = `${base}-${crypto.randomBytes(2).toString("hex")}`;
  }
  return slug;
}

const makeSku = (slug, { size, color }) => slugify(`${slug}-${size}-${color}`).toUpperCase();

async function assertCategoryExists(categoryId) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category) throw new AppError("Category not found", 400);
}

// ── browsing (public and admin) ──
export async function listProducts(q, { includeHidden = false } = {}) {
  const hasPrice = q.minPrice !== undefined || q.maxPrice !== undefined;
  const hasVariantFilter = q.size || q.color;

  const where = {
    ...(includeHidden ? {} : { isActive: true }),
    ...(q.search && {
      OR: [
        { name: { contains: q.search, mode: "insensitive" } },
        { description: { contains: q.search, mode: "insensitive" } },
      ],
    }),
    ...(q.category && { category: { slug: q.category } }),
    ...(hasPrice && {
      price: {
        ...(q.minPrice !== undefined && { gte: q.minPrice }),
        ...(q.maxPrice !== undefined && { lte: q.maxPrice }),
      },
    }),
    ...(hasVariantFilter && {
      variants: {
        some: {
          stock: { gt: 0 },
          ...(q.size && { size: { equals: q.size, mode: "insensitive" } }),
          ...(q.color && { color: { equals: q.color, mode: "insensitive" } }),
        },
      },
    }),
  };

  const orderBy = {
    newest: { createdAt: "desc" },
    price_asc: { price: "asc" },
    price_desc: { price: "desc" },
  }[q.sort];

  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      include: {
        category: { select: { name: true, slug: true } },
        images: { orderBy: { position: "asc" }, take: 1 },
        variants: { select: { id: true, size: true, color: true, stock: true } },
      },
    }),
  ]);

  return {
    products,
    pagination: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  };
}

export async function getProductBySlug(slug) {
  const product = await prisma.product.findFirst({
    where: { slug, isActive: true },
    include: {
      category: { select: { name: true, slug: true } },
      images: { orderBy: { position: "asc" } },
      variants: { orderBy: [{ size: "asc" }, { color: "asc" }] },
    },
  });
  if (!product) throw new AppError("Product not found", 404);
  return { product };
}

// ── admin ──
export async function getProductById(id) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: true,
      images: { orderBy: { position: "asc" } },
      variants: true,
    },
  });
  if (!product) throw new AppError("Product not found", 404);
  return { product };
}

export async function createProduct({ variants, ...data }) {
  await assertCategoryExists(data.categoryId);
  const slug = await uniqueSlug(data.name);

  const product = await prisma.product.create({
    data: {
      ...data,
      slug,
      variants: { create: variants.map((v) => ({ ...v, sku: makeSku(slug, v) })) },
    },
    include: { variants: true },
  });
  return { product };
}

export async function updateProduct(id, data) {
  if (data.categoryId) await assertCategoryExists(data.categoryId);
  // We don't change the slug on rename, so existing links keep working
  const product = await prisma.product.update({ where: { id }, data });
  return { product };
}

export async function addVariant(productId, data) {
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw new AppError("Product not found", 404);

  const exists = await prisma.productVariant.findUnique({
    where: { productId_size_color: { productId, size: data.size, color: data.color } },
  });
  if (exists) throw new AppError("That size and color already exists for this product", 409);

  const variant = await withStockAlert(productId, () =>
    prisma.productVariant.create({
      data: { ...data, productId, sku: makeSku(product.slug, data) },
    })
  );
  return { variant };
}

export async function updateVariant(id, data) {
  const current = await prisma.productVariant.findUnique({ where: { id }, include: { product: true } });
  if (!current) throw new AppError("Variant not found", 404);

  const size = data.size ?? current.size;
  const color = data.color ?? current.color;

  if (size !== current.size || color !== current.color) {
    const clash = await prisma.productVariant.findUnique({
      where: { productId_size_color: { productId: current.productId, size, color } },
    });
    if (clash) throw new AppError("That size and color already exists for this product", 409);
    data.sku = makeSku(current.product.slug, { size, color });
  }

  const variant = await withStockAlert(current.productId, () =>
    prisma.productVariant.update({ where: { id }, data })
  );
}

export async function deleteVariant(id) {
  await prisma.productVariant.delete({ where: { id } });
  return { message: "Variant deleted" };
}