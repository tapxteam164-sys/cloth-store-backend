import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as c from "./payments.controller.js";
import { initializeSchema } from "./payments.schemas.js";

const router = Router();

router.post("/initialize", requireAuth, validate(initializeSchema), c.initialize);
router.get("/verify/:reference", requireAuth, c.verify);
router.post("/webhook", c.webhook); // public: Paystack calls it, protected by the signature

export default router;