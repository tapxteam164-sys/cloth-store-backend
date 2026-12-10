import { asyncHandler } from "../../utils/asyncHandler.js";
import * as s from "./products.service.js";
import { listQuerySchema } from "./products.schemas.js";

// public
export const list = asyncHandler(async (req, res) => {
  const query = listQuerySchema.parse(req.query);
  res.json({ success: true, ...(await s.listProducts(query)) });
});

export const getBySlug = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.getProductBySlug(req.params.slug)) });
});

// admin
export const adminList = asyncHandler(async (req, res) => {
  const query = listQuerySchema.parse(req.query);
  res.json({ success: true, ...(await s.listProducts(query, { includeHidden: true })) });
});

export const adminGet = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.getProductById(req.params.id)) });
});

export const create = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, ...(await s.createProduct(req.body)) });
});

export const update = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.updateProduct(req.params.id, req.body)) });
});

export const addVariant = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, ...(await s.addVariant(req.params.id, req.body)) });
});

export const updateVariant = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.updateVariant(req.params.variantId, req.body)) });
});

export const deleteVariant = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.deleteVariant(req.params.variantId)) });
});