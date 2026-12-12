import { asyncHandler } from "../../utils/asyncHandler.js";
import * as s from "./reviews.service.js";
import { listQuerySchema } from "./reviews.schemas.js";

export const list = asyncHandler(async (req, res) => {
  const query = listQuerySchema.parse(req.query);
  res.json({ success: true, ...(await s.listReviews(req.params.slug, query)) });
});

export const create = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, ...(await s.createReview(req.user.id, req.params.slug, req.body)) });
});

export const update = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.updateReview(req.user.id, req.params.id, req.body)) });
});

export const remove = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.deleteReview(req.user.id, req.params.id)) });
});

export const adminRemove = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.adminDeleteReview(req.params.id)) });
});