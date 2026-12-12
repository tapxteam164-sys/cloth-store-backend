import { asyncHandler } from "../../utils/asyncHandler.js";
import * as s from "./admin.service.js";
import {
  periodSchema, topProductsSchema, lowStockSchema, usersQuerySchema, activityQuerySchema,
} from "./admin.schemas.js";

export const summary = asyncHandler(async (req, res) => {
  const { days } = periodSchema.parse(req.query);
  res.json({ success: true, ...(await s.getSummary(days)) });
});

export const sales = asyncHandler(async (req, res) => {
  const { days } = periodSchema.parse(req.query);
  res.json({ success: true, ...(await s.getSales(days)) });
});

export const topProducts = asyncHandler(async (req, res) => {
  const { days, limit } = topProductsSchema.parse(req.query);
  res.json({ success: true, ...(await s.getTopProducts(days, limit)) });
});

export const lowStock = asyncHandler(async (req, res) => {
  const { threshold } = lowStockSchema.parse(req.query);
  res.json({ success: true, ...(await s.getLowStock(threshold)) });
});

export const listUsers = asyncHandler(async (req, res) => {
  const query = usersQuerySchema.parse(req.query);
  res.json({ success: true, ...(await s.listUsers(query)) });
});

export const getUser = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.getUser(req.params.id)) });
});

export const blockUser = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.setBlocked(req.user.id, req.params.id, req.body.blocked)) });
});

export const activity = asyncHandler(async (req, res) => {
  const query = activityQuerySchema.parse(req.query);
  res.json({ success: true, ...(await s.listActivity(query)) });
});