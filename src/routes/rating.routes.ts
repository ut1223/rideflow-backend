import { Router } from "express";
import { createRatingHandler } from "../controllers/rating.controller";
import { authenticate } from "../middleware/auth.middleware";
import { authorize } from "../middleware/role.middleware";
import { validate } from "../middleware/validate.middleware";
import { createRatingSchema } from "../validators/rating.validator";
import { ROLES } from "../constants/roles";

const router = Router();

router.post(
  "/",
  authenticate,
  authorize(ROLES.RIDER),
  validate(createRatingSchema),
  createRatingHandler
);

export default router;
