import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as c from "./cart.controller.js";
import { addItemSchema, updateItemSchema } from "./cart.schemas.js";

const router = Router();
router.use(requireAuth);

router.get("/", c.get);
router.post("/items", validate(addItemSchema), c.add);
router.patch("/items/:itemId", validate(updateItemSchema), c.update);
router.delete("/items/:itemId", c.remove);
router.delete("/", c.clear);

export default router;