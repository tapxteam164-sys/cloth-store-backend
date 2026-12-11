import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as c from "./orders.controller.js";
import { checkoutSchema, updateStatusSchema } from "./orders.schemas.js";

export const customerRouter = Router();
customerRouter.use(requireAuth);
customerRouter.post("/", validate(checkoutSchema), c.checkout);
customerRouter.get("/", c.listMine);
customerRouter.get("/:id", c.getMine);
customerRouter.post("/:id/cancel", c.cancelMine);

export const adminRouter = Router();
adminRouter.get("/", c.adminList);
adminRouter.get("/:id", c.adminGet);
adminRouter.patch("/:id/status", validate(updateStatusSchema), c.adminUpdateStatus);
adminRouter.post("/:id/cancel", c.adminCancel);