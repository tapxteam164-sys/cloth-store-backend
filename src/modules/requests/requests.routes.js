import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { upload } from "../../middleware/upload.js";
import * as c from "./requests.controller.js";
import { createRequestSchema, fulfillSchema } from "./requests.schemas.js";

export const customerRouter = Router();
customerRouter.use(requireAuth);
// upload.single runs first so the text fields are available to validate()
customerRouter.post("/", upload.single("image"), validate(createRequestSchema), c.create);
customerRouter.get("/", c.listMine);
customerRouter.post("/:id/close", c.closeMine);

export const adminRouter = Router();
adminRouter.get("/", c.adminList);
adminRouter.get("/:id/suggestions", c.adminSuggestions);
adminRouter.post("/:id/fulfill", validate(fulfillSchema), c.adminFulfill);
adminRouter.post("/:id/close", c.adminClose);