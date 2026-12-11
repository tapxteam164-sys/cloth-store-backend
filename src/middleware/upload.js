import multer from "multer";
import { AppError } from "../utils/AppError.js";

const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB per image
  fileFilter: (req, file, cb) => {
    if (!ALLOWED.includes(file.mimetype)) {
      return cb(new AppError("Only JPG, PNG or WebP images are allowed", 400));
    }
    cb(null, true);
  },
});