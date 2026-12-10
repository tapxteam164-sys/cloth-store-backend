import { z } from "zod";

// Sizes are stored as "M", "XL"; colors as "Black", "Navy blue"
const size = z.string().trim().min(1).max(10).transform((s) => s.toUpperCase());
const color = z
  .string()
  .trim()
  .min(2)
  .max(30)
  .transform((s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase());

export const variantSchema = z.object({
  size,
  color,
  stock: z.coerce.number().int().min(0).default(0),
});

export const updateVariantSchema = z
  .object({
    size: size.optional(),
    color: color.optional(),
    stock: z.coerce.number().int().min(0).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, "Send at least one field to update");

const productBase = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional(),
  price: z.coerce.number().positive("Price must be more than 0").max(100000000),
  categoryId: z.string().min(1, "Category is required"),
  isActive: z.boolean().optional(),
});

export const createProductSchema = productBase
  .extend({ variants: z.array(variantSchema).default([]) })
  .refine(
    (d) => new Set(d.variants.map((v) => `${v.size}-${v.color}`)).size === d.variants.length,
    "Each size and color combination can only appear once"
  );

export const updateProductSchema = productBase
  .partial()
  .refine((d) => Object.keys(d).length > 0, "Send at least one field to update");

// For the URL part: /api/products?search=hoodie&page=2
export const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().optional(), // category slug
  size: z.string().trim().optional(),
  color: z.string().trim().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sort: z.enum(["newest", "price_asc", "price_desc"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});