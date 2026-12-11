import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import * as c from "./wishlist.controller.js";

const router = Router();
router.use(requireAuth);

router.get("/", c.list);
router.post("/:productId", c.add);
router.delete("/:productId", c.remove);

export default router;