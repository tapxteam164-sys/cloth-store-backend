import { asyncHandler } from "../../utils/asyncHandler.js";
import * as s from "./categories.service.js";

export const list = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.listCategories()) });
});

export const create = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, ...(await s.createCategory(req.body)) });
});

export const update = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.updateCategory(req.params.id, req.body)) });
});

export const remove = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.deleteCategory(req.params.id)) });
});