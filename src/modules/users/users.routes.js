import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as c from "./users.controller.js";
import {
  updateProfileSchema,
  changePasswordSchema,
  createAddressSchema,
  updateAddressSchema,
} from "./users.schemas.js";

const router = Router();

router.use(requireAuth); // every route below needs a logged-in user

router.patch("/me", validate(updateProfileSchema), c.updateProfile);
router.patch("/me/password", validate(changePasswordSchema), c.changePassword);

router.get("/me/addresses", c.listAddresses);
router.post("/me/addresses", validate(createAddressSchema), c.createAddress);
router.patch("/me/addresses/:id", validate(updateAddressSchema), c.updateAddress);
router.delete("/me/addresses/:id", c.deleteAddress);

export default router;