import { asyncHandler } from "../../utils/asyncHandler.js";
import * as s from "./wishlist.service.js";

export const list = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.listWishlist(req.user.id)) });
});

export const add = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, ...(await s.addToWishlist(req.user.id, req.params.productId)) });
});

export const remove = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.removeFromWishlist(req.user.id, req.params.productId)) });
});