import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import * as c from "./admin.controller.js";
import { blockSchema } from "./admin.schemas.js";

const router = Router();

router.get("/dashboard/summary", c.summary);
router.get("/dashboard/sales", c.sales);
router.get("/dashboard/top-products", c.topProducts);
router.get("/dashboard/low-stock", c.lowStock);

router.get("/users", c.listUsers);
router.get("/users/:id", c.getUser);
router.patch("/users/:id/block", validate(blockSchema), c.blockUser);

router.get("/activity", c.activity);

export default router;