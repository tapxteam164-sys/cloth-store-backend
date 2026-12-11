import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import * as c from "./products.controller.js";
import { upload } from "../../middleware/upload.js";
import * as img from "./images.controller.js";
import { createProductSchema, updateProductSchema, variantSchema, updateVariantSchema } from "./products.schemas.js";

export const publicRouter = Router();
publicRouter.get("/", c.list);
publicRouter.get("/:slug", c.getBySlug);

export const adminRouter = Router();
adminRouter.get("/", c.adminList);
adminRouter.post("/", validate(createProductSchema), c.create);
adminRouter.get("/:id", c.adminGet);
adminRouter.patch("/:id", validate(updateProductSchema), c.update);
adminRouter.post("/:id/variants", validate(variantSchema), c.addVariant);
adminRouter.patch("/:id/variants/:variantId", validate(updateVariantSchema), c.updateVariant);
adminRouter.delete("/:id/variants/:variantId", c.deleteVariant);
adminRouter.post("/:id/images", upload.array("images", 5), img.uploadImages);
adminRouter.delete("/:id/images/:imageId", img.removeImage);