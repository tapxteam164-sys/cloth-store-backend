import { asyncHandler } from "../../utils/asyncHandler.js";
import * as s from "./users.service.js";

export const updateProfile = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.updateProfile(req.user.id, req.body)) });
});

export const changePassword = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.changePassword(req.user.id, req.body)) });
});

export const listAddresses = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.listAddresses(req.user.id)) });
});

export const createAddress = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, ...(await s.createAddress(req.user.id, req.body)) });
});

export const updateAddress = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.updateAddress(req.user.id, req.params.id, req.body)) });
});

export const deleteAddress = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.deleteAddress(req.user.id, req.params.id)) });
});