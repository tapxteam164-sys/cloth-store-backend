import { asyncHandler } from "../../utils/asyncHandler.js";
import * as s from "./notifications.service.js";
import { listQuerySchema } from "./notifications.schemas.js";

export const list = asyncHandler(async (req, res) => {
  const query = listQuerySchema.parse(req.query);
  res.json({ success: true, ...(await s.listNotifications(req.user.id, query)) });
});

export const count = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.getUnreadCount(req.user.id)) });
});

export const read = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.markRead(req.user.id, req.params.id)) });
});

export const readAll = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.markAllRead(req.user.id)) });
});