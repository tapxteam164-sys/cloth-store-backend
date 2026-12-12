import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as c from "./reviews.controller.js";
import { reviewSchema, updateReviewSchema } from "./reviews.schemas.js";

// Mounted at /api/products: reading is public, writing needs a login
export const productReviewsRouter = Router();
productReviewsRouter.get("/:slug/reviews", c.list);
productReviewsRouter.post("/:slug/reviews", requireAuth, validate(reviewSchema), c.create);

// Mounted at /api/reviews: a user managing their own review
export const myReviewsRouter = Router();
myReviewsRouter.use(requireAuth);
myReviewsRouter.patch("/:id", validate(updateReviewSchema), c.update);
myReviewsRouter.delete("/:id", c.remove);

// Mounted at /api/admin/reviews
export const adminRouter = Router();
adminRouter.delete("/:id", c.adminRemove);