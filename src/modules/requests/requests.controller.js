import { asyncHandler } from "../../utils/asyncHandler.js";
import * as s from "./requests.service.js";
import { listQuerySchema } from "./requests.schemas.js";

// customer
export const create = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, ...(await s.createRequest(req.user.id, req.body, req.file)) });
});

export const listMine = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.listMyRequests(req.user.id)) });
});

export const closeMine = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.closeRequest(req.params.id, req.user.id)) });
});

// admin
export const adminList = asyncHandler(async (req, res) => {
  const query = listQuerySchema.parse(req.query);
  res.json({ success: true, ...(await s.adminListRequests(query)) });
});

export const adminSuggestions = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.suggestProducts(req.params.id)) });
});

export const adminFulfill = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.fulfillRequest(req.params.id, req.body.productId)) });
});

export const adminClose = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.closeRequest(req.params.id)) });
});