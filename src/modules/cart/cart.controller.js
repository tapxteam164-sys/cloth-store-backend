import { asyncHandler } from "../../utils/asyncHandler.js";
import * as s from "./cart.service.js";

export const get = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.getCart(req.user.id)) });
});

export const add = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, ...(await s.addItem(req.user.id, req.body)) });
});

export const update = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.updateItem(req.user.id, req.params.itemId, req.body)) });
});

export const remove = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.removeItem(req.user.id, req.params.itemId)) });
});

export const clear = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.clearCart(req.user.id)) });
});