import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { slugify } from "../../utils/slugify.js";

export async function listCategories() {
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { products: { where: { isActive: true } } } } },
  });
  return { categories };
}

export async function createCategory({ name }) {
  const category = await prisma.category.create({ data: { name, slug: slugify(name) } });
  return { category };
}

export async function updateCategory(id, { name }) {
  const category = await prisma.category.update({
    where: { id },
    data: { name, slug: slugify(name) },
  });
  return { category };
}

export async function deleteCategory(id) {
  const count = await prisma.product.count({ where: { categoryId: id } });
  if (count > 0) {
    throw new AppError("This category still has products. Move or hide them first.", 409);
  }
  await prisma.category.delete({ where: { id } });
  return { message: "Category deleted" };
}