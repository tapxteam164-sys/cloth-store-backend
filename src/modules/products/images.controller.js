import { asyncHandler } from "../../utils/asyncHandler.js";
import * as s from "./images.service.js";

export const uploadImages = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, ...(await s.addImages(req.params.id, req.files)) });
});

export const removeImage = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await s.deleteImage(req.params.id, req.params.imageId)) });
});