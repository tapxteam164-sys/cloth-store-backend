import { asyncHandler } from "../../utils/asyncHandler.js";
import * as s from "./orders.service.js";
import { listQuerySchema } from "./orders.schemas.js";

// customer
export const checkout = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, ...(await s.checkout(req.user.id, req.body)) });
});

export const listMine = asyncHandler(async (req, res) => {
  const query = listQuerySchema.parse(req.query);
  res.json({ success: true, ...(await s.listMyOrders(req.user.id, query)) });
});

export const getMine = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.getMyOrder(req.user.id, req.params.id)) });
});

export const cancelMine = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.cancelOrder(req.params.id, req.user.id)) });
});

// admin
export const adminList = asyncHandler(async (req, res) => {
  const query = listQuerySchema.parse(req.query);
  res.json({ success: true, ...(await s.adminListOrders(query)) });
});

export const adminGet = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.adminGetOrder(req.params.id)) });
});

export const adminUpdateStatus = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.updateStatus(req.params.id, req.body.status)) });
});

export const adminCancel = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.cancelOrder(req.params.id)) });
});