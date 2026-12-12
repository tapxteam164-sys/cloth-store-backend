import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import * as c from "./notifications.controller.js";

const router = Router();
router.use(requireAuth);

router.get("/", c.list);
router.get("/unread-count", c.count);
router.patch("/read-all", c.readAll);
router.patch("/:id/read", c.read);

export default router;