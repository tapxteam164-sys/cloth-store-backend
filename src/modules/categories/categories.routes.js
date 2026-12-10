import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import * as c from "./categories.controller.js";
import { categorySchema } from "./categories.schemas.js";

export const publicRouter = Router();
publicRouter.get("/", c.list);

export const adminRouter = Router();
adminRouter.post("/", validate(categorySchema), c.create);
adminRouter.patch("/:id", validate(categorySchema), c.update);
adminRouter.delete("/:id", c.remove);